"""记忆卡插画接口：「写穿搭故事」直达生成。

与现有 /story-generations（文字故事 + PIL 拼图）并存，互不影响：
本路由只负责「为一套 Outfit 生成水彩主插画并挂到 story.image_url」。
"""
from fastapi import APIRouter, HTTPException, Request

from ..card_image import generate_card_image
from ..common import fail, media_url, ok, outfit_view
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import CardImageOut, Envelope

router = APIRouter(prefix="/api/card-images", tags=["记忆卡插画"])


def _ensure_story(db, outfit_id):
    """直达生成时若还没有 story，先建一条空 story 作为卡片挂载点（日记 PATCH 的目标）。"""
    row = db.execute("SELECT * FROM stories WHERE outfit_id=? AND owner_id=?", (outfit_id, OWNER)).fetchone()
    if row:
        return dict(row)
    sid, timestamp = uid(), now()
    db.execute(
        "INSERT INTO stories (id,owner_id,outfit_id,title,content,date,created_at,updated_at,card_image_ref) "
        "VALUES (?,?,?,?,?,?,?,?,?)",
        (sid, OWNER, outfit_id, "", "", timestamp[:10], timestamp, timestamp, None),
    )
    return dict(db.execute("SELECT * FROM stories WHERE id=?", (sid,)).fetchone())


@router.post("/{outfit_id}", response_model=Envelope[CardImageOut])
def create_for_outfit(outfit_id: str, request: Request):
    """为指定 outfit 生成记忆卡插画（同步 30~90s，前端轮询 story.status）。"""
    settings = request.app.state.settings
    with connect(settings) as db:
        outfit_view(db, outfit_id)  # 校验归属（不存在会 404）
        story = _ensure_story(db, outfit_id)
        db.execute(
            "UPDATE stories SET status='generating', updated_at=? WHERE id=? AND owner_id=?",
            (now(), story["id"], OWNER),
        )

    try:
        media_ref, character = generate_card_image(settings, request.app.state.story_image, outfit_id)
    except HTTPException as error:
        # 额度用尽 / 参数不合法等业务错误：保留原始状态码与错误码，前端才能区分「重试」和「额度用完」
        with connect(settings) as db:
            db.execute(
                "UPDATE stories SET status='failed', updated_at=? WHERE id=? AND owner_id=?",
                (now(), story["id"], OWNER),
            )
        raise
    except Exception as error:  # 供应商失败不自动降级，交给前端给「重试 / 改用拼贴卡」
        with connect(settings) as db:
            db.execute(
                "UPDATE stories SET status='failed', updated_at=? WHERE id=? AND owner_id=?",
                (now(), story["id"], OWNER),
            )
        fail(502, "CARD_IMAGE_FAILED", str(error))

    with connect(settings) as db:
        # 先登记 media，再写 story.image_url，保证前端拿到 URL 时图已可读
        db.execute(
            "INSERT OR IGNORE INTO media (id,owner_id,filename,mime,created_at,claimed) VALUES (?,?,?,?,?,1)",
            (media_ref, OWNER, f"{media_ref}.png", "image/png", now()),
        )
        db.execute(
            "UPDATE stories SET status='ready', image_url=?, character=?, updated_at=? WHERE id=? AND owner_id=?",
            (media_ref, character, now(), story["id"], OWNER),
        )
        saved = dict(db.execute("SELECT * FROM stories WHERE id=?", (story["id"],)).fetchone())

    return ok({
        "story_id": saved["id"],
        "status": saved["status"],
        "character": saved["character"],
        "image_ref": saved["image_url"],
        "image_url": media_url(saved["image_url"]) if saved["image_url"] else None,
    }, "记忆卡已生成")
