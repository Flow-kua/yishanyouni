import io
import json
import warnings

from fastapi import APIRouter, File, Form, Request, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

from starlette.concurrency import run_in_threadpool

from ..adapters.chat_completion import ProviderAuthenticationError
from ..common import clothing_view, fail, media_url, ok, outfit_view, owned
from ..config import OWNER
from ..db import connect, now, uid
from ..schemas import Category, ClothingCreate, ClothingPatch, ClothingOut, DraftOut, Envelope, OutfitOut

router = APIRouter(prefix="/api/clothes", tags=["衣橱"])
ALLOWED = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}


def recognize(request, media):
    adapter = request.app.state.providers["recognition"]
    try:
        suggested = adapter.recognize(request.app.state.settings.media_dir / media["filename"])
        return {"status": "succeeded", "provider": adapter.provider, "is_mock": adapter.is_mock, "suggestions": suggested, "error": None}
    except ProviderAuthenticationError as exc:
        error = f"{exc}。你也可以手动填写衣物属性"
    except Exception:
        error = "识别暂不可用，可以重试或手动填写"
    return {"status": "failed", "provider": adapter.provider, "is_mock": adapter.is_mock, "suggestions": {"name": "", "category": "其他", "color": ""}, "error": error}


@router.get("/drafts", response_model=Envelope[list[DraftOut]])
def drafts(request: Request):
    with connect(request.app.state.settings) as db:
        rows = db.execute("SELECT * FROM media WHERE owner_id=? AND claimed=0 AND recognition IS NOT NULL ORDER BY created_at DESC", (OWNER,)).fetchall()
        return ok([{**json.loads(r["recognition"]), "image_ref": r["id"], "image_url": media_url(r["id"])} for r in rows])


@router.post("/recognitions", response_model=Envelope[DraftOut])
async def recognition(request: Request, file: UploadFile | None = File(None), image_ref: str | None = Form(None)):
    settings = request.app.state.settings
    if (file is None) == (image_ref is None):
        fail(422, "INVALID_UPLOAD", "请上传一张图片，或指定待确认图片重试")
    with connect(settings) as db:
        if image_ref:
            media = owned(db, "media", image_ref)
            if media["claimed"]:
                fail(409, "ALREADY_SAVED", "图片已保存为衣物，请在衣橱编辑")
        else:
            if file.content_type not in ALLOWED:
                fail(415, "INVALID_IMAGE", "仅支持 JPEG、PNG、WebP 图片")
            content = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
            await file.close()
            if len(content) > settings.max_upload_mb * 1024 * 1024:
                fail(413, "FILE_TOO_LARGE", f"图片不能超过 {settings.max_upload_mb} MB")
            try:
                with warnings.catch_warnings():
                    warnings.simplefilter("error", Image.DecompressionBombWarning)
                    with Image.open(io.BytesIO(content)) as candidate:
                        if candidate.format != ALLOWED[file.content_type] or candidate.width * candidate.height > 24_000_000:
                            fail(415, "INVALID_IMAGE", "图片内容与类型不符，或分辨率超过 2400 万像素")
                        candidate.verify()
                    with Image.open(io.BytesIO(content)) as source:
                        normalized = ImageOps.exif_transpose(source).convert("RGB")
                        normalized.thumbnail((2048, 2048))
                ref = uid()
                filename = f"{ref}.jpg"
                normalized.save(settings.media_dir / filename, "JPEG", quality=90)
            except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning):
                fail(415, "INVALID_IMAGE", "图片无法解码，请更换有效的 JPEG、PNG 或 WebP")
            media = {"id": ref, "filename": filename, "claimed": 0}
            db.execute("INSERT INTO media (id,owner_id,filename,mime,created_at) VALUES (?,?,?,?,?)", (ref, OWNER, filename, "image/jpeg", now()))
    result = await run_in_threadpool(recognize, request, media)
    with connect(settings) as db:
        updated = db.execute("UPDATE media SET recognition=? WHERE id=? AND claimed=0",
                             (json.dumps(result, ensure_ascii=False), media["id"]))
        if updated.rowcount == 0:
            fail(409, "ALREADY_SAVED", "图片已保存为衣物，请在衣橱编辑")
    return ok({**result, "image_ref": media["id"], "image_url": media_url(media["id"])}, "请确认衣物属性后保存")


@router.post("", status_code=201, response_model=Envelope[ClothingOut])
def create(body: ClothingCreate, request: Request):
    with connect(request.app.state.settings) as db:
        db.execute("BEGIN IMMEDIATE")
        media = owned(db, "media", body.image_ref)
        if media["claimed"] or not media["recognition"]:
            fail(409, "ALREADY_SAVED", "此图片已使用，或不是待确认上传图片")
        recognition = json.loads(media["recognition"])
        cid, timestamp = uid(), now()
        columns = ("id", "owner_id", "name", "category", "sub_category", "color", "image_ref", "recognition_status", "recognition_provider", "created_at", "updated_at", "deleted_at", "material", "pattern", "style", "season", "occasion", "fit", "color_group")
        values = (cid, OWNER, body.name, body.category, body.sub_category, body.color, body.image_ref, recognition["status"], recognition["provider"], timestamp, timestamp, None, body.material, body.pattern, json.dumps(body.style, ensure_ascii=False) if body.style is not None else None, json.dumps(body.season, ensure_ascii=False) if body.season is not None else None, json.dumps(body.occasion, ensure_ascii=False) if body.occasion is not None else None, body.fit, body.color_group)
        db.execute(f"INSERT INTO clothes ({', '.join(columns)}) VALUES ({', '.join('?' for _ in columns)})", values)
        db.execute("UPDATE media SET claimed=1 WHERE id=?", (body.image_ref,))
        return ok(clothing_view(owned(db, "clothes", cid)), "已加入衣橱")


@router.get("", response_model=Envelope[list[ClothingOut]])
def listing(request: Request, category: Category | None = None):
    with connect(request.app.state.settings) as db:
        sql = "SELECT * FROM clothes WHERE owner_id=? AND deleted_at IS NULL"
        args = [OWNER]
        if category:
            sql += " AND category=?"
            args.append(category)
        return ok([clothing_view(r) for r in db.execute(sql + " ORDER BY created_at DESC", args)])


@router.get("/{cid}/outfits", response_model=Envelope[list[OutfitOut]])
def related(cid: str, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "clothes", cid)
        rows = db.execute("SELECT o.id FROM outfits o JOIN outfit_items i ON i.outfit_id=o.id WHERE o.owner_id=? AND i.clothing_id=? ORDER BY o.created_at DESC", (OWNER, cid)).fetchall()
        return ok([outfit_view(db, row["id"]) for row in rows])


@router.get("/{cid}", response_model=Envelope[ClothingOut])
def detail(cid: str, request: Request):
    with connect(request.app.state.settings) as db:
        return ok(clothing_view(owned(db, "clothes", cid, active=True)))


@router.patch("/{cid}", response_model=Envelope[ClothingOut])
def update(cid: str, body: ClothingPatch, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "clothes", cid, active=True)
        updates = body.model_dump(exclude_unset=True)
        for field in ("style", "season", "occasion"):
            if field in updates and updates[field] is not None:
                updates[field] = json.dumps(updates[field], ensure_ascii=False)
        if updates:
            updates["updated_at"] = now()
            db.execute(f"UPDATE clothes SET {', '.join(k + '=?' for k in updates)} WHERE id=? AND owner_id=?", [*updates.values(), cid, OWNER])
        return ok(clothing_view(owned(db, "clothes", cid)), "属性已保存")


@router.delete("/{cid}", response_model=Envelope[None])
def delete(cid: str, request: Request):
    with connect(request.app.state.settings) as db:
        owned(db, "clothes", cid, active=True)
        db.execute("UPDATE clothes SET deleted_at=?, updated_at=? WHERE id=? AND owner_id=?", (now(), now(), cid, OWNER))
    return ok(message="已移出衣橱，历史穿搭仍然保留")
