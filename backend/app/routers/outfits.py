import hashlib
import json
from typing import Annotated

from fastapi import APIRouter, Header, Request

from ..common import fail, ok, outfit_view, owned
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import Envelope, OutfitCreate, OutfitOut

router = APIRouter(prefix="/api/outfits", tags=["套装与星云"])


@router.post("", status_code=201, response_model=Envelope[OutfitOut])
def create(body: OutfitCreate, request: Request, idempotency_key: Annotated[str, Header(min_length=8, max_length=128)]):
    digest = hashlib.sha256(json.dumps(body.model_dump(), sort_keys=True).encode()).hexdigest()
    with connect(request.app.state.settings) as db:
        db.execute("BEGIN IMMEDIATE")
        existing = db.execute("SELECT id,payload_hash FROM outfits WHERE owner_id=? AND idempotency_key=?", (OWNER, idempotency_key)).fetchone()
        if existing:
            if existing["payload_hash"] != digest:
                fail(409, "IDEMPOTENCY_CONFLICT", "此提交标识已用于另一套穿搭，请重新确认")
            return ok(outfit_view(db, existing["id"]), "套装已保存，本次返回已有记录")
        clothes = [owned(db, "clothes", cid, active=True) for cid in body.clothing_ids]
        oid, sid, timestamp = uid(), uid(), now()
        db.execute("INSERT INTO outfits VALUES (?,?,?,?,?,?)", (oid, OWNER, body.style, timestamp, idempotency_key, digest))
        for position, c in enumerate(clothes):
            db.execute("INSERT INTO outfit_items VALUES (?,?,?,?,?,?,?)", (oid, c["id"], c["name"], c["category"], c["color"], c["image_ref"], position))
        db.execute("INSERT INTO stories (id, owner_id, outfit_id, title, content, date, created_at, updated_at, card_image_ref) VALUES (?,?,?,?,?,?,?,?,?)", (sid, OWNER, oid, "", "", timestamp[:10], timestamp, timestamp, None))
        return ok(outfit_view(db, oid), "穿搭与空白故事已保存")


@router.get("", response_model=Envelope[list[OutfitOut]])
def listing(request: Request):
    with connect(request.app.state.settings) as db:
        rows = db.execute("SELECT id FROM outfits WHERE owner_id=? ORDER BY created_at DESC", (OWNER,)).fetchall()
        return ok([outfit_view(db, row["id"]) for row in rows])


@router.get("/{oid}", response_model=Envelope[OutfitOut])
def detail(oid: str, request: Request):
    with connect(request.app.state.settings) as db:
        return ok(outfit_view(db, oid))
