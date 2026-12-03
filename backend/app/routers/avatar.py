import json

from fastapi import APIRouter, Request

from ..common import ok
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import AvatarConfigOut, AvatarConfigPut, Envelope

router = APIRouter(prefix="/api/avatar", tags=["数字人"])


@router.get("/config")
def get_config(request: Request):
    with connect(request.app.state.settings) as db:
        row = db.execute("SELECT * FROM avatar_configs WHERE owner_id=?", (OWNER,)).fetchone()
        if row is None:
            return ok({"config": {}})
        result = dict(row)
        result["config"] = json.loads(result["config"])
        return ok(result)


@router.put("/config", response_model=Envelope[AvatarConfigOut])
def put_config(body: AvatarConfigPut, request: Request):
    timestamp = now()
    serialized = json.dumps(body.config, ensure_ascii=False)
    with connect(request.app.state.settings) as db:
        row = db.execute("SELECT id FROM avatar_configs WHERE owner_id=?", (OWNER,)).fetchone()
        if row is None:
            avatar_id = uid()
            db.execute("INSERT INTO avatar_configs (id, owner_id, config, updated_at) VALUES (?,?,?,?)", (avatar_id, OWNER, serialized, timestamp))
        else:
            avatar_id = row["id"]
            db.execute("UPDATE avatar_configs SET config=?, updated_at=? WHERE owner_id=?", (serialized, timestamp, OWNER))
        saved = db.execute("SELECT * FROM avatar_configs WHERE id=?", (avatar_id,)).fetchone()
    result = dict(saved)
    result["config"] = json.loads(result["config"])
    return ok(result, "数字人配置已保存")
