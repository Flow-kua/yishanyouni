from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Header, Request
from fastapi.responses import FileResponse
from PIL import Image, ImageOps
from pydantic import Field, field_validator

from ..common import fail, ok
from ..db import connect, uid
from ..demo_seed import ASSETS
from ..schemas import Identifier, Input
from .public_wardrobe import owner_hash, public_image, samples_catalog, tryon_image, tryon_url

router = APIRouter(prefix="/api/public/wardrobe", tags=["公开试衣"])


class PublicTryOnCreate(Input):
    clothing_ids: list[Identifier] = Field(min_length=1, max_length=20)
    gender: Literal["female", "male"] = "female"

    @field_validator("clothing_ids")
    @classmethod
    def unique(cls, ids):
        if len(ids) != len(set(ids)):
            raise ValueError("请勿重复选择衣物")
        return ids


def enabled(settings, adapter):
    return not adapter.is_mock and all((
        settings.oss_endpoint, settings.oss_bucket, settings.ali_ak_id, settings.ali_ak_secret,
    ))


def job_view(job):
    if job is None:
        return None
    return {
        "status": job["status"], "gender": job["gender"], "error": job["error"],
        "result_url": tryon_url(job["publication_id"], job["result_id"]) if job["result_id"] else None,
    }


def check_owner(db, item_id, token):
    row = db.execute(
        "SELECT 1 FROM public_wardrobe WHERE id=? AND kind='outfit' AND owner_hash=?",
        (item_id, owner_hash(token)),
    ).fetchone()
    if row is None:
        fail(404, "NOT_FOUND", "这套公开穿搭不存在")


def execute(settings, adapter, item_id, task_id, paths, categories, gender):
    try:
        with connect(settings) as db:
            started = db.execute(
                "UPDATE public_tryon_jobs SET status='processing' WHERE publication_id=? AND id=? AND status='pending'",
                (item_id, task_id),
            )
            if not started.rowcount:
                return
        with TemporaryDirectory(dir=settings.data_dir) as directory:
            raw = Path(directory) / "result.png"
            normalized = Path(directory) / "result.jpg"
            adapter.render(paths, raw, gender=gender, categories=categories)
            with Image.open(raw) as generated:
                if generated.width * generated.height > 24_000_000:
                    raise ValueError("试衣图尺寸过大")
                ImageOps.exif_transpose(generated).convert("RGB").save(normalized, "JPEG", quality=90)
            with connect(settings) as db:
                db.execute("BEGIN IMMEDIATE")
                job = db.execute(
                    "SELECT result_id FROM public_tryon_jobs WHERE publication_id=? AND id=?", (item_id, task_id),
                ).fetchone()
                if job is None:
                    return
                destination = tryon_image(settings, task_id)
                normalized.replace(destination)
                try:
                    db.execute(
                        "UPDATE public_tryon_jobs SET status='succeeded', result_id=?, error=NULL WHERE publication_id=?",
                        (task_id, item_id),
                    )
                    db.commit()
                except Exception:
                    destination.unlink(missing_ok=True)
                    raise
            if job["result_id"]:
                tryon_image(settings, job["result_id"]).unlink(missing_ok=True)
        return
    except TimeoutError:
        error = "云端试衣超时，可以重试。"
    except Exception:
        error = "云端试衣未完成，已保留原公开预览。"
    with connect(settings) as db:
        db.execute(
            "UPDATE public_tryon_jobs SET status='failed', error=? WHERE publication_id=? AND id=? AND status IN ('pending','processing')",
            (error, item_id, task_id),
        )


@router.get("/tryon-capabilities")
def capabilities(request: Request):
    adapter = request.app.state.providers["tryon"]
    return ok({"enabled": enabled(request.app.state.settings, adapter), "max_items": getattr(adapter, "max_items", 6)})


@router.post("/{item_id}/tryon", status_code=202)
def start(
    item_id: Identifier, body: PublicTryOnCreate, request: Request, background: BackgroundTasks,
    x_publication_token: Annotated[str, Header()] = "",
):
    settings = request.app.state.settings
    adapter = request.app.state.providers["tryon"]
    with connect(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        check_owner(db, item_id, x_publication_token)
        if not enabled(settings, adapter):
            fail(503, "PUBLIC_TRYON_UNAVAILABLE", "服务器尚未配置真实云端试衣。")
        if len(body.clothing_ids) > getattr(adapter, "max_items", 6):
            fail(422, "TRYON_TOO_MANY_ITEMS", f"云端试衣最多支持 {getattr(adapter, 'max_items', 6)} 件衣物。")
        current = db.execute("SELECT * FROM public_tryon_jobs WHERE publication_id=?", (item_id,)).fetchone()
        if current and current["status"] in {"pending", "processing"}:
            return ok(job_view(current), "这套公开穿搭已在生成")

        catalog = samples_catalog(settings)
        paths, categories = [], []
        for clothing_id in body.clothing_ids:
            sample = catalog.get(clothing_id)
            if sample:
                path, category = ASSETS / sample["photo"], sample["attributes"]["category"]
            else:
                clothing = db.execute(
                    "SELECT category FROM public_wardrobe WHERE id=? AND kind='clothing'", (clothing_id,),
                ).fetchone()
                if clothing is None:
                    fail(422, "CLOTHING_NOT_PUBLIC", "云端试衣只能选用已公开的衣物。")
                path, category = public_image(settings, clothing_id), clothing["category"]
            if not path.is_file():
                fail(422, "PUBLIC_IMAGE_MISSING", "有公开衣物的图片已不可用，请重新选择。")
            paths.append(path)
            categories.append(category)
        task_id = uid()
        db.execute("""
            INSERT INTO public_tryon_jobs (publication_id, id, status, gender)
            VALUES (?, ?, 'pending', ?)
            ON CONFLICT(publication_id) DO UPDATE SET
                id=excluded.id, status=excluded.status, gender=excluded.gender, error=NULL
        """, (item_id, task_id, body.gender))
        job = db.execute("SELECT * FROM public_tryon_jobs WHERE publication_id=?", (item_id,)).fetchone()
    background.add_task(execute, settings, adapter, item_id, task_id, paths, categories, body.gender)
    return ok(job_view(job), "已发起云端试衣")


@router.get("/{item_id}/tryon")
def detail(item_id: Identifier, request: Request, x_publication_token: Annotated[str, Header()] = ""):
    with connect(request.app.state.settings) as db:
        check_owner(db, item_id, x_publication_token)
        job = db.execute("SELECT * FROM public_tryon_jobs WHERE publication_id=?", (item_id,)).fetchone()
        return ok(job_view(job))


@router.get("/{item_id}/tryon/images/{result_id}")
def image(item_id: Identifier, result_id: Identifier, request: Request):
    settings = request.app.state.settings
    with connect(settings) as db:
        job = db.execute(
            "SELECT 1 FROM public_tryon_jobs WHERE publication_id=? AND result_id=?", (item_id, result_id),
        ).fetchone()
    path = tryon_image(settings, result_id)
    if job is None or not path.is_file():
        fail(404, "NOT_FOUND", "试衣图不存在")
    return FileResponse(path, media_type="image/jpeg")
