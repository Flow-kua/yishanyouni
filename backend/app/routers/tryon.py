from fastapi import APIRouter, BackgroundTasks, Request

from ..common import fail, ok, outfit_view, owned, task_view
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import Envelope, TaskOut, TryOnCreate

router = APIRouter(prefix="/api/tryon/tasks", tags=["虚拟试衣"])


def execute(settings, adapter, tid, gender):
    try:
        with connect(settings) as db:
            task = owned(db, "tryon_tasks", tid)
            outfit = outfit_view(db, task["outfit_id"])
            image_paths = [settings.media_dir / owned(db, "media", c["image_ref"])["filename"] for c in outfit["items"]]
            categories = [c["category"] for c in outfit["items"]]
            db.execute("UPDATE tryon_tasks SET status='processing', updated_at=? WHERE id=? AND owner_id=?", (now(), tid, OWNER))
        ref = uid()
        filename = f"{ref}.png"
        adapter.render(image_paths, settings.media_dir / filename, gender=gender, categories=categories)
        with connect(settings) as db:
            db.execute("INSERT INTO media (id,owner_id,filename,mime,created_at,claimed) VALUES (?,?,?,?,?,1)", (ref, OWNER, filename, "image/png", now()))
            db.execute("UPDATE tryon_tasks SET status='succeeded', result_ref=?, updated_at=? WHERE id=? AND owner_id=?", (ref, now(), tid, OWNER))
    except TimeoutError:
        with connect(settings) as db:
            db.execute("UPDATE tryon_tasks SET status='failed', error='试衣生成超时，请重试', updated_at=? WHERE id=? AND owner_id=?", (now(), tid, OWNER))
    except Exception:
        with connect(settings) as db:
            db.execute("UPDATE tryon_tasks SET status='failed', error='试衣未完成，请重试；套装与故事已保留', updated_at=? WHERE id=? AND owner_id=?", (now(), tid, OWNER))


@router.post("", status_code=202, response_model=Envelope[TaskOut])
def create(body: TryOnCreate, request: Request, background: BackgroundTasks):
    adapter = request.app.state.providers["tryon"]
    with connect(request.app.state.settings) as db:
        owned(db, "outfits", body.outfit_id)
        # 同一套装已有运行中任务时复用，避免重复点击生成并行任务。
        db.execute("BEGIN IMMEDIATE")
        active = db.execute("SELECT * FROM tryon_tasks WHERE outfit_id=? AND owner_id=? AND status IN ('pending','processing') ORDER BY rowid DESC LIMIT 1", (body.outfit_id, OWNER)).fetchone()
        if active:
            return ok(task_view(active))
        max_items = getattr(adapter, "max_items", None)
        if max_items is not None:
            item_count = db.execute("SELECT COUNT(*) FROM outfit_items WHERE outfit_id=?", (body.outfit_id,)).fetchone()[0]
            if item_count > max_items:
                fail(422, "TRYON_TOO_MANY_ITEMS", f"当前试衣服务最多支持 {max_items} 件衣物，已保存的搭配可以在穿搭记忆中查看。")
        tid, timestamp = uid(), now()
        db.execute("INSERT INTO tryon_tasks VALUES (?,?,?,?,?,?,?,?,?,?)", (tid, OWNER, body.outfit_id, "pending", adapter.provider, int(adapter.is_mock), None, None, timestamp, timestamp))
        result = task_view(owned(db, "tryon_tasks", tid))
    background.add_task(execute, request.app.state.settings, adapter, tid, body.gender)
    return ok(result, "已创建试衣任务")


@router.get("/{tid}", response_model=Envelope[TaskOut])
def detail(tid: str, request: Request):
    with connect(request.app.state.settings) as db:
        return ok(task_view(owned(db, "tryon_tasks", tid)))
