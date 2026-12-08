import json
from typing import get_args

from fastapi import HTTPException

from .config import OWNER
from .schemas import ColorGroup, Fit, Material, OccasionTag, Pattern, SeasonTag, StyleTag

_CLOTHING_VALUES = {
    "material": set(get_args(Material)),
    "pattern": set(get_args(Pattern)),
    "style": set(get_args(StyleTag)),
    "season": set(get_args(SeasonTag)),
    "occasion": set(get_args(OccasionTag)),
    "fit": set(get_args(Fit)),
    "color_group": set(get_args(ColorGroup)),
}


def fail(status, code, message):
    raise HTTPException(status, {"code": code, "message": message})


def ok(data=None, message="操作成功"):
    return {"data": data, "message": message}


def owned(db, table, item_id, *, active=False):
    # 表名来自服务端固定常量，禁止接收客户端提供的表名。
    assert table in {"clothes", "outfits", "stories", "media", "tryon_tasks", "stylist_sessions"}
    suffix = " AND deleted_at IS NULL" if active else ""
    row = db.execute(f"SELECT * FROM {table} WHERE id=? AND owner_id=?{suffix}", (item_id, OWNER)).fetchone()
    if row is None:
        fail(404, "NOT_FOUND", "记录不存在或已删除")
    return dict(row)


def media_url(ref):
    return f"/api/media/{ref}"


def clothing_view(row):
    clothing = dict(row)
    for field in ("material", "pattern", "fit", "color_group"):
        value = clothing.get(field)
        if value is not None and (not isinstance(value, str) or value not in _CLOTHING_VALUES[field]):
            clothing[field] = None
    for field in ("style", "season", "occasion"):
        value = clothing.get(field)
        if not isinstance(value, str):
            clothing[field] = None
            continue
        try:
            parsed = json.loads(value)
        except (TypeError, ValueError):
            clothing[field] = None
            continue
        clothing[field] = parsed if isinstance(parsed, list) and all(isinstance(item, str) and item in _CLOTHING_VALUES[field] for item in parsed) else None
    return {**clothing, "image_url": media_url(clothing["image_ref"])}


def task_view(row):
    if row is None:
        return None
    return {
        **dict(row),
        "is_mock": bool(row["is_mock"]),
        "result_url": media_url(row["result_ref"]) if row["result_ref"] else None,
        "clothing_ids": json.loads(row["clothing_ids"]) if row["clothing_ids"] else None,
    }


def story_view(row):
    if row is None:
        return None
    story = dict(row)
    if story.get("image_url"):
        story["image_url"] = media_url(story["image_url"])
    return story


def outfit_view(db, item_id):
    outfit = owned(db, "outfits", item_id)
    outfit.pop("payload_hash")
    outfit.pop("idempotency_key")
    items = db.execute("SELECT i.*, c.deleted_at FROM outfit_items i JOIN clothes c ON c.id=i.clothing_id WHERE i.outfit_id=? ORDER BY position", (item_id,)).fetchall()
    outfit["items"] = [clothing_view(i) for i in items]
    story = db.execute("SELECT * FROM stories WHERE outfit_id=? AND owner_id=?", (item_id, OWNER)).fetchone()
    outfit["story"] = story_view(story)
    task = db.execute("SELECT * FROM tryon_tasks WHERE outfit_id=? AND owner_id=? ORDER BY rowid DESC LIMIT 1", (item_id, OWNER)).fetchone()
    outfit["tryon_task"] = task_view(task)
    return outfit
