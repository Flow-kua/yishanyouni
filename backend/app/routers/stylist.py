from fastapi import APIRouter, Request

from ..adapters.chat_completion import ProviderAuthenticationError
from ..common import clothing_view, fail, ok, owned
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import Envelope, RecommendationOut, SessionOut, StylistInput

router = APIRouter(prefix="/api/stylist", tags=["穿搭助手"])


def respond(body, request, mode):
    settings = request.app.state.settings
    sid = body.session_id or uid()
    rounds = body.context_rounds or settings.chat_rounds
    with connect(settings) as db:
        # 查询和校验只使用本地身份；不相信前端传入的衣橱或推荐 ID。
        clothes = [clothing_view(c) for c in db.execute("SELECT * FROM clothes WHERE owner_id=? AND deleted_at IS NULL ORDER BY created_at DESC", (OWNER,))]
        valid = {c["id"] for c in clothes}
        if not set(body.selected_ids).issubset(valid):
            fail(422, "INVALID_SELECTION", "选择中有失效衣物，请刷新衣橱后重试")
        if body.session_id:
            owned(db, "stylist_sessions", sid)
        history = list(reversed([dict(r) for r in db.execute("SELECT role,content FROM chat_messages WHERE session_id=? ORDER BY id DESC LIMIT ?", (sid, rounds * 2))]))
    try:
        result = request.app.state.providers["stylist"].respond(clothes, body.selected_ids, body.text, history, mode)
    except ProviderAuthenticationError as exc:
        fail(502, "PROVIDER_AUTH_FAILED", str(exc))
    except TimeoutError:
        fail(504, "PROVIDER_TIMEOUT", "助手响应超时，请稍后重试")
    except Exception:
        fail(502, "PROVIDER_FAILED", "助手暂不可用，请稍后重试")
    recommendations = result.get("clothing_ids", [])
    if len(recommendations) != len(set(recommendations)) or not set(recommendations).issubset(valid):
        fail(502, "INVALID_RECOMMENDATION", "助手返回了无效衣物，当前选择未改变")
    # 星云会并行请求不同风格的建议，等模型返回后再持有 SQLite 写事务。
    with connect(settings) as db:
        if not body.session_id:
            db.execute("INSERT INTO stylist_sessions VALUES (?,?,?)", (sid, OWNER, now()))
        for role, content in (("user", body.text), ("assistant", result["content"])):
            db.execute("INSERT INTO chat_messages (session_id,role,content,created_at) VALUES (?,?,?,?)", (sid, role, content, now()))
    return ok({**result, "session_id": sid, "context_rounds": rounds})


@router.post("/recommend", response_model=Envelope[RecommendationOut])
def recommend(body: StylistInput, request: Request):
    return respond(body, request, "recommend")


@router.post("/chat", response_model=Envelope[RecommendationOut])
def chat(body: StylistInput, request: Request):
    return respond(body, request, "chat")


@router.get("/sessions/{sid}", response_model=Envelope[SessionOut])
def session(sid: str, request: Request):
    with connect(request.app.state.settings) as db:
        result = owned(db, "stylist_sessions", sid)
        result["messages"] = [dict(m) for m in db.execute("SELECT role,content,created_at FROM chat_messages WHERE session_id=? ORDER BY id", (sid,))]
        return ok(result)


@router.delete("/sessions/{sid}/messages", response_model=Envelope[None])
def clear(sid: str, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "stylist_sessions", sid)
        db.execute("DELETE FROM chat_messages WHERE session_id=?", (sid,))
    return ok(message="聊天已清空，衣物选择不受影响")
