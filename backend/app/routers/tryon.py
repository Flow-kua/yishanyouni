import json

from fastapi import APIRouter, BackgroundTasks, Request

from ..common import fail, ok, outfit_view, owned, task_view
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import Envelope, TaskOut, TryOnCreate

router = APIRouter(prefix="/api/tryon/tasks", tags=["虚拟试衣"])


def execute(settings, adapter, tid):
    try:
        with connect(settings) as db:
            task = owned(db, "tryon_tasks", tid)
            outfit = outfit_view(db, task["outfit_id"])
            selected = set(json.loads(task["clothing_ids"]))
            items = [item for item in outfit["items"] if item["clothing_id"] in selected]
            image_paths = [settings.media_dir / owned(db, "media", c["image_ref"])["filename"] for c in items]
            categories = [c["category"] for c in items]
            db.execute("UPDATE tryon_tasks SET status='processing', updated_at=? WHERE id=? AND owner_id=?", (now(), tid, OWNER))
        ref = uid()
        filename = f"{ref}.png"
        adapter.render(image_paths, settings.media_dir / filename, gender=task["gender"], categories=categories)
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
        db.execute("BEGIN IMMEDIATE")
        owned(db, "outfits", body.outfit_id)
        rows = db.execute(
            "SELECT clothing_id FROM outfit_items WHERE outfit_id=? ORDER BY position", (body.outfit_id,),
        ).fetchall()
        outfit_ids = [row["clothing_id"] for row in rows]
        selected = set(body.clothing_ids if body.clothing_ids is not None else outfit_ids)
        if not selected or not selected.issubset(outfit_ids):
            fail(422, "INVALID_TRYON_SELECTION", "请从这套穿搭中选择试穿衣物。")
        max_items = getattr(adapter, "max_items", None)
        if max_items is not None and len(selected) > max_items:
            fail(422, "TRYON_TOO_MANY_ITEMS", f"当前试衣服务最多支持 {max_items} 件，请减少本次试穿衣物。")
        selection = json.dumps([cid for cid in outfit_ids if cid in selected])
        active = db.execute("SELECT * FROM tryon_tasks WHERE outfit_id=? AND owner_id=? AND status IN ('pending','processing') ORDER BY rowid DESC LIMIT 1", (body.outfit_id, OWNER)).fetchone()
        if active:
            if active["gender"] == body.gender and active["clothing_ids"] == selection:
                return ok(task_view(active))
            fail(409, "TRYON_IN_PROGRESS", "这套穿搭已有进行中的试衣任务，请等待完成后调整选项。")
        tid, timestamp = uid(), now()
        db.execute(
            "INSERT INTO tryon_tasks (id, owner_id, outfit_id, status, provider, is_mock, created_at, updated_at, gender, clothing_ids)"
            " VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)",
            (tid, OWNER, body.outfit_id, adapter.provider, int(adapter.is_mock), timestamp, timestamp, body.gender, selection),
        )
        result = task_view(owned(db, "tryon_tasks", tid))
    background.add_task(execute, request.app.state.settings, adapter, tid)
    return ok(result, "已创建试衣任务")


@router.get("/{tid}", response_model=Envelope[TaskOut])
def detail(tid: str, request: Request):
    with connect(request.app.state.settings) as db:
        return ok(task_view(owned(db, "tryon_tasks", tid)))
