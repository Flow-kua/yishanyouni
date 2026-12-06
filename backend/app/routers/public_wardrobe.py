import hashlib
import io
import json
import re
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, Header, Request, UploadFile
from fastapi.responses import FileResponse
from PIL import Image, ImageOps, UnidentifiedImageError

from ..common import fail, ok
from ..db import connect, now, uid
from ..demo_seed import ASSETS
from ..schemas import Category, Identifier

router = APIRouter(prefix="/api/public/wardrobe", tags=["公开衣橱"])
token_pattern = re.compile(r"[a-f0-9]{64}")


def view(row):
    result = row["result_id"] if "result_id" in row.keys() else None
    return {
        "id": row["id"], "kind": row["kind"], "title": row["title"],
        "category": row["category"], "color": row["color"], "created_at": row["created_at"],
        "image_url": tryon_url(row["id"], result) if result else f"/api/public/wardrobe/images/{row['id']}",
        "is_tryon": bool(result or row["is_tryon"]),
    }


def public_image(settings, item_id):
    return settings.data_dir / "public_wardrobe" / f"{item_id}.jpg"


def tryon_image(settings, result_id):
    return settings.data_dir / "public_wardrobe" / f"tryon-{result_id}.jpg"


def tryon_url(publication_id, result_id):
    return f"/api/public/wardrobe/{publication_id}/tryon/images/{result_id}"


def owner_hash(token):
    if not token_pattern.fullmatch(token):
        fail(404, "NOT_FOUND", "公开记录不存在")
    return hashlib.sha256(token.encode()).hexdigest()


def samples_catalog(settings):
    if not settings.seed_demo_wardrobe:
        return {}
    items = json.loads((ASSETS / "manifest.json").read_text(encoding="utf-8"))
    return {hashlib.sha256(item["photo"].encode()).hexdigest()[:32]: item for item in items}


@router.get("/samples")
def samples(request: Request):
    return ok([
        {
            **item["attributes"],
            "id": item_id,
            "image_url": f"/api/public/wardrobe/samples/{item['photo']}",
        }
        for item_id, item in samples_catalog(request.app.state.settings).items()
    ])


@router.get("/samples/{filename}")
def sample_image(filename: str):
    if not re.fullmatch(r"(?:top|pants)-[0-9]{2}\.jpg", filename):
        fail(404, "NOT_FOUND", "图片不存在")
    path = ASSETS / filename
    if not path.is_file():
        fail(404, "NOT_FOUND", "图片不存在")
    return FileResponse(path, media_type="image/jpeg")


@router.get("")
def listing(request: Request):
    with connect(request.app.state.settings) as db:
        rows = db.execute("""
            SELECT p.*, t.result_id FROM public_wardrobe p
            LEFT JOIN public_tryon_jobs t ON t.publication_id=p.id
            ORDER BY p.created_at DESC, p.id DESC
        """).fetchall()
        return ok([view(row) for row in rows])


@router.post("", status_code=201)
def publish(
    request: Request,
    kind: Annotated[Literal["clothing", "outfit"], Form()],
    title: Annotated[str, Form(min_length=1, max_length=120)],
    publication_token: Annotated[str, Form(pattern=r"^[a-f0-9]{64}$")],
    file: Annotated[UploadFile, File()],
    category: Annotated[Category | None, Form()] = None,
    color: Annotated[str | None, Form(max_length=100)] = None,
    is_tryon: Annotated[bool, Form()] = False,
):
    if not title.strip() or (kind == "clothing" and not (category and color and color.strip())):
        fail(422, "INVALID_PUBLICATION", "请填写公开内容的名称和必要属性")
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        fail(415, "INVALID_PUBLIC_IMAGE", "只支持 JPEG、PNG 或 WebP 图片")
    settings = request.app.state.settings
    limit = settings.max_upload_mb * 1024 * 1024
    content = file.file.read(limit + 1)
    if len(content) > limit:
        fail(413, "FILE_TOO_LARGE", f"公开图片不能超过 {settings.max_upload_mb} MB")
    try:
        with Image.open(io.BytesIO(content)) as source:
            if source.format not in {"JPEG", "PNG", "WEBP"} or source.width * source.height > 24_000_000:
                fail(415, "INVALID_PUBLIC_IMAGE", "图片格式或分辨率不受支持")
            normalized = ImageOps.exif_transpose(source).convert("RGBA")
            normalized.thumbnail((1600, 1600))
        preview = Image.new("RGB", normalized.size, "white")
        preview.paste(normalized, mask=normalized.getchannel("A"))
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        fail(415, "INVALID_PUBLIC_IMAGE", "无法读取这张图片")

    token_hash = owner_hash(publication_token)
    with connect(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        existing = db.execute("SELECT * FROM public_wardrobe WHERE owner_hash=?", (token_hash,)).fetchone()
        if existing:
            return ok(view(existing), "已公开")
        item_id = uid()
        path = public_image(settings, item_id)
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            preview.save(path, "JPEG", quality=88)
            db.execute(
                "INSERT INTO public_wardrobe (id, kind, title, category, color, owner_hash, created_at, is_tryon)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (item_id, kind, title.strip(), category if kind == "clothing" else None,
                 color.strip() if kind == "clothing" and color else None, token_hash, now(), kind == "outfit" and is_tryon),
            )
            row = db.execute("SELECT * FROM public_wardrobe WHERE id=?", (item_id,)).fetchone()
            db.commit()
        except Exception:
            path.unlink(missing_ok=True)
            raise
    return ok(view(row), "已公开到衣橱")


@router.get("/images/{item_id}")
def image(item_id: Identifier, request: Request):
    settings = request.app.state.settings
    with connect(settings) as db:
        row = db.execute("SELECT 1 FROM public_wardrobe WHERE id=?", (item_id,)).fetchone()
    path = public_image(settings, item_id)
    if row is None or not path.is_file():
        fail(404, "NOT_FOUND", "公开图片不存在")
    return FileResponse(path, media_type="image/jpeg")


@router.delete("/{item_id}")
def withdraw(item_id: Identifier, request: Request, x_publication_token: Annotated[str, Header()] = ""):
    settings = request.app.state.settings
    with connect(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        job = db.execute("SELECT result_id FROM public_tryon_jobs WHERE publication_id=?", (item_id,)).fetchone()
        changed = db.execute("DELETE FROM public_wardrobe WHERE id=? AND owner_hash=?", (item_id, owner_hash(x_publication_token)))
        if changed.rowcount != 1:
            fail(404, "NOT_FOUND", "公开记录不存在")
    public_image(settings, item_id).unlink(missing_ok=True)
    if job and job["result_id"]:
        tryon_image(settings, job["result_id"]).unlink(missing_ok=True)
    return ok(message="已撤回公开")
