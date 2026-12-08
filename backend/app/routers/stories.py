import sqlite3

from fastapi import APIRouter, Request

from ..common import fail, ok, owned, story_view
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import Envelope, StoryCreate, StoryPatch, StoryOut

router = APIRouter(prefix="/api/stories", tags=["穿搭故事"])


@router.post("", status_code=201, response_model=Envelope[StoryOut])
def create(body: StoryCreate, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "outfits", body.outfit_id)
        sid, timestamp = uid(), now()
        try:
            db.execute("INSERT INTO stories (id, owner_id, outfit_id, title, content, date, created_at, updated_at, card_image_ref) VALUES (?,?,?,?,?,?,?,?,?)", (sid, OWNER, body.outfit_id, "", "", timestamp[:10], timestamp, timestamp, None))
        except sqlite3.IntegrityError:
            fail(409, "STORY_EXISTS", "这套穿搭已有故事卡片")
        return ok(story_view(owned(db, "stories", sid)), "已创建空白故事卡片")


@router.get("", response_model=Envelope[list[StoryOut]])
def listing(request: Request):
    with connect(request.app.state.settings) as db:
        return ok([story_view(r) for r in db.execute("SELECT * FROM stories WHERE owner_id=? ORDER BY created_at DESC", (OWNER,))])


@router.get("/{sid}", response_model=Envelope[StoryOut])
def detail(sid: str, request: Request):
    with connect(request.app.state.settings) as db:
        return ok(story_view(owned(db, "stories", sid)))


@router.patch("/{sid}", response_model=Envelope[StoryOut])
def update(sid: str, body: StoryPatch, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "stories", sid)
        fields = body.model_dump(exclude_unset=True)
        if not fields:
            return ok(story_view(owned(db, "stories", sid)), "没有需要保存的修改")
        if "date" in fields and fields["date"] is not None:
            fields["date"] = fields["date"].isoformat()
        if "favorite" in fields and fields["favorite"] is not None:
            fields["favorite"] = int(bool(fields["favorite"]))
        assignments = ", ".join(f"{key}=?" for key in fields)
        db.execute(f"UPDATE stories SET {assignments}, updated_at=? WHERE id=? AND owner_id=?",
                   (*fields.values(), now(), sid, OWNER))
        return ok(story_view(owned(db, "stories", sid)), "故事已保存")


@router.delete("/{sid}", response_model=Envelope[None])
def delete(sid: str, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "stories", sid)
        db.execute("DELETE FROM stories WHERE id=? AND owner_id=?", (sid, OWNER))
    return ok(message="故事卡片已删除，套装仍然保留")
