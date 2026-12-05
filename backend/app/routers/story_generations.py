import json

from fastapi import APIRouter, BackgroundTasks, Request

from ..common import fail, media_url, ok, owned
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import Envelope, StoryAdoptIn, StoryGenerationCreate, StoryGenerationOut, StoryOut

router = APIRouter(tags=["故事生成"])

_EXTENDED_FIELDS = ("material", "pattern", "style", "season", "occasion", "fit", "color_group")


def _generation_view(row):
    generation = {**dict(row), "is_mock": bool(row["is_mock"])}
    generation["card_image_url"] = media_url(row["card_image_ref"]) if row["card_image_ref"] else None
    return generation


def _owned_generation(db, generation_id):
    row = db.execute("SELECT * FROM story_generations WHERE id=? AND owner_id=?", (generation_id, OWNER)).fetchone()
    if row is None:
        fail(404, "NOT_FOUND", "记录不存在或已删除")
    return dict(row)


def _decode_extended(value):
    if value is None:
        return None
    try:
        return json.loads(value) if isinstance(value, str) and value.startswith("[") else value
    except (TypeError, ValueError):
        return None


def _build_inputs(db, settings, story_id):
    story = owned(db, "stories", story_id)
    outfit = owned(db, "outfits", story["outfit_id"])
    rows = db.execute(
        """
        SELECT i.name, i.category, i.color, i.image_ref,
               c.material, c.pattern, c.style, c.season, c.occasion, c.fit, c.color_group
        FROM outfit_items i
        LEFT JOIN clothes c ON c.id=i.clothing_id
        WHERE i.outfit_id=?
        ORDER BY i.position
        """,
        (outfit["id"],),
    ).fetchall()
    items = []
    for row in rows:
        item = {field: row[field] for field in ("name", "category", "color", "image_ref")}
        item.update({field: _decode_extended(row[field]) for field in _EXTENDED_FIELDS})
        items.append(item)
    outfit_summary = {"style": outfit["style"], "items": items}

    result = db.execute(
        """
        SELECT m.filename
        FROM tryon_tasks t
        JOIN media m ON m.id=t.result_ref
        WHERE t.outfit_id=? AND t.owner_id=? AND t.status='succeeded' AND t.result_ref IS NOT NULL
        ORDER BY t.created_at DESC, t.rowid DESC
        LIMIT 1
        """,
        (outfit["id"], OWNER),
    ).fetchone()
    effect_images = [settings.media_dir / result["filename"]] if result else []
    return outfit_summary, effect_images


def execute(settings, adapter, generation_id, prompt=""):
    try:
        with connect(settings) as db:
            generation = _owned_generation(db, generation_id)
            db.execute("UPDATE story_generations SET status='processing', updated_at=? WHERE id=? AND owner_id=?", (now(), generation_id, OWNER))
            outfit_summary, effect_images = _build_inputs(db, settings, generation["story_id"])

        ref = uid()
        card_image_path = settings.media_dir / f"{ref}.png"
        result = adapter.generate(outfit_summary, effect_images, prompt, card_image_path=card_image_path)
        title = result["title"]
        content = result["content"]
        card_image_ref = ref if card_image_path.exists() else None
        with connect(settings) as db:
            if card_image_ref:
                db.execute(
                    "INSERT INTO media (id,owner_id,filename,mime,created_at,claimed) VALUES (?,?,?,?,?,1)",
                    (ref, OWNER, card_image_path.name, "image/png", now()),
                )
            db.execute(
                "UPDATE story_generations SET status='succeeded', title=?, content=?, card_image_ref=?, error=NULL, updated_at=? WHERE id=? AND owner_id=?",
                (title, content, card_image_ref, now(), generation_id, OWNER),
            )
    except TimeoutError:
        with connect(settings) as db:
            db.execute(
                "UPDATE story_generations SET status='failed', error='故事生成超时，请重试', updated_at=? WHERE id=? AND owner_id=?",
                (now(), generation_id, OWNER),
            )
    except Exception:
        with connect(settings) as db:
            db.execute(
                "UPDATE story_generations SET status='failed', error='故事生成失败，请重试', updated_at=? WHERE id=? AND owner_id=?",
                (now(), generation_id, OWNER),
            )


@router.post("/api/stories/{sid}/generations", status_code=202, response_model=Envelope[StoryGenerationOut])
def create(sid: str, request: Request, background: BackgroundTasks, body: StoryGenerationCreate | None = None):
    with connect(request.app.state.settings) as db:
        owned(db, "stories", sid)
        if "story" not in request.app.state.providers:
            fail(502, "STORY_PROVIDER_NOT_READY", "故事生成服务尚未就绪，请稍后重试")
        db.execute("BEGIN IMMEDIATE")
        active = db.execute(
            "SELECT * FROM story_generations WHERE story_id=? AND owner_id=? AND status IN ('pending','processing') ORDER BY rowid DESC LIMIT 1",
            (sid, OWNER),
        ).fetchone()
        if active:
            return ok(_generation_view(active))
        adapter = request.app.state.providers["story"]
        generation_id, timestamp = uid(), now()
        db.execute(
            "INSERT INTO story_generations (id, owner_id, story_id, status, provider, is_mock, title, content, card_image_ref, error, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (generation_id, OWNER, sid, "pending", adapter.provider, int(adapter.is_mock), None, None, None, None, timestamp, timestamp),
        )
        result = _generation_view(_owned_generation(db, generation_id))
    prompt = body.prompt if body and body.prompt is not None else ""
    background.add_task(execute, request.app.state.settings, adapter, generation_id, prompt)
    return ok(result, "已创建故事生成任务")


@router.get("/api/story-generations/{gid}", response_model=Envelope[StoryGenerationOut])
def detail(gid: str, request: Request):
    with connect(request.app.state.settings) as db:
        return ok(_generation_view(_owned_generation(db, gid)))


@router.post("/api/stories/{sid}/adopt", response_model=Envelope[StoryOut])
def adopt(sid: str, body: StoryAdoptIn, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "stories", sid)
        generation = _owned_generation(db, body.generation_id)
        if generation["story_id"] != sid:
            fail(409, "GENERATION_STORY_MISMATCH", "生成结果不属于这张故事卡片")
        if generation["status"] != "succeeded":
            fail(409, "GENERATION_NOT_READY", "故事生成尚未成功，暂时不能采纳")
        db.execute(
            "UPDATE stories SET title=?, content=?, card_image_ref=?, updated_at=? WHERE id=? AND owner_id=?",
            ((generation["title"] or "")[:120], (generation["content"] or "")[:10000], generation["card_image_ref"], now(), sid, OWNER),
        )
        story = owned(db, "stories", sid)
    return ok(story, "已采纳故事生成结果")
