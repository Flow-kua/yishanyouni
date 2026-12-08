"""临时试衣任务。结果在领取前短暂保存在进程内存中。"""

import io
import logging
from dataclasses import dataclass
from pathlib import Path
from secrets import compare_digest, token_hex
from tempfile import TemporaryDirectory
from threading import Lock, Timer
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.responses import Response
from PIL import Image, ImageOps, UnidentifiedImageError

from ..common import fail, ok
from ..schemas import Category, Identifier
from .public_tryon import enabled

router = APIRouter(prefix="/api/device-tryon", tags=["临时试衣"])
RESULT_SECONDS = 300
MAX_JOBS = 8
MAX_RUNNING = 2


@dataclass
class Job:
    token: str
    status: str = "pending"
    image: bytes | None = None
    error: str | None = None


class DeviceTryOnJobs:
    def __init__(self):
        self.jobs: dict[str, Job] = {}
        self.lock = Lock()

    def add(self):
        with self.lock:
            running = sum(job.status in {"pending", "processing"} for job in self.jobs.values())
            if running >= MAX_RUNNING or len(self.jobs) >= MAX_JOBS:
                fail(429, "TRYON_BUSY", "试衣请求较多，请稍后重试。")
            job_id, job = token_hex(16), Job(token_hex(32))
            self.jobs[job_id] = job
            return job_id, job

    def remove(self, job_id):
        with self.lock:
            self.jobs.pop(job_id, None)

    def execute(self, job_id, job, adapter, images, gender, categories):
        def render():
            with TemporaryDirectory(prefix="yishan-tryon-") as directory:
                paths = [Path(directory, f"{index}.jpg") for index in range(len(images))]
                for path, content in zip(paths, images):
                    path.write_bytes(content)
                output = Path(directory, "result")
                adapter.render_temporary(paths, output, gender=gender, categories=categories)
                return jpeg(output)
        self.execute_image(job_id, job, render, "试衣")

    def execute_image(self, job_id, job, render, label):
        with self.lock:
            job.status = "processing"
        image, error = None, None
        try:
            image = render()
        except HTTPException as exc:
            error = exc.detail.get("message") if isinstance(exc.detail, dict) else None
            error = error or f"{label}未完成，请重试。"
        except TimeoutError:
            error = f"{label}服务超时，请重试。"
        except Exception as exc:
            logging.getLogger("yishan").warning("临时%s失败（%s，状态 %s）", label, type(exc).__name__, getattr(exc, "status", None))
            error = f"{label}未完成，请重试。"
        with self.lock:
            job.status = "failed" if error else "succeeded"
            job.image, job.error = image, error
        expiry = Timer(RESULT_SECONDS, self.remove, args=(job_id,))
        expiry.daemon = True
        expiry.start()

    def get(self, job_id, token):
        job = self.jobs.get(job_id)
        if job is None or not token.isascii() or not compare_digest(job.token, token):
            fail(404, "TRYON_NOT_FOUND", "试衣任务已过期或不存在，请重新生成。")
        return job


def jpeg(source):
    with Image.open(source) as original:
        if original.format not in {"JPEG", "PNG", "WEBP"} or original.width * original.height > 24_000_000:
            raise ValueError("图片格式或尺寸不受支持")
        image = ImageOps.exif_transpose(original).convert("RGBA")
        image.thumbnail((1600, 1600))
    white = Image.new("RGB", image.size, "white")
    white.paste(image, mask=image.getchannel("A"))
    with io.BytesIO() as result:
        white.save(result, format="JPEG", quality=92)
        return result.getvalue()


def read_images(files, limit):
    images = []
    for file in files:
        content = file.file.read(limit + 1)
        if len(content) > limit:
            fail(413, "FILE_TOO_LARGE", "单张图片超过上传大小限制。")
        try:
            images.append(jpeg(io.BytesIO(content)))
        except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
            fail(415, "INVALID_IMAGE", "有图片无法读取，请更换图片。")
    return images


@router.get("/capabilities")
def capabilities(request: Request):
    adapter = request.app.state.providers["tryon"]
    return ok({
        "enabled": enabled(request.app.state.settings, adapter) and callable(getattr(adapter, "render_temporary", None)),
        "max_items": getattr(adapter, "max_items", None),
    })


@router.post("/jobs", status_code=202)
def start(
    request: Request,
    background: BackgroundTasks,
    files: Annotated[list[UploadFile], File()],
    categories: Annotated[list[Category], Form()],
    gender: Annotated[Literal["female", "male"], Form()],
    x_device_tryon: Annotated[Literal["1"], Header()],
):
    settings = request.app.state.settings
    adapter = request.app.state.providers["tryon"]
    maximum = getattr(adapter, "max_items", 6)
    if not enabled(settings, adapter) or not callable(getattr(adapter, "render_temporary", None)):
        fail(503, "TRYON_UNAVAILABLE", "服务器尚未配置真实试衣。")
    if not files or len(files) != len(categories) or len(files) > maximum:
        fail(422, "INVALID_TRYON_SELECTION", f"请选择 1–{maximum} 件衣物，每件都需要类别。")

    jobs = request.app.state.device_tryon_jobs
    job_id, job = jobs.add()
    try:
        images = read_images(files, settings.max_upload_mb * 1024 * 1024)
        background.add_task(jobs.execute, job_id, job, adapter, images, gender, categories)
    except Exception:
        jobs.remove(job_id)
        raise
    return ok({"id": job_id, "token": job.token})


@router.get("/jobs/{job_id}")
def detail(request: Request, job_id: Identifier, x_tryon_token: Annotated[str, Header()] = ""):
    jobs = request.app.state.device_tryon_jobs
    with jobs.lock:
        job = jobs.get(job_id, x_tryon_token)
        return ok({"status": job.status, "error": job.error})


@router.get("/jobs/{job_id}/image", response_class=Response)
def image(request: Request, job_id: Identifier, x_tryon_token: Annotated[str, Header()] = ""):
    jobs = request.app.state.device_tryon_jobs
    with jobs.lock:
        job = jobs.get(job_id, x_tryon_token)
        if job.image is None:
            fail(409, "TRYON_IMAGE_UNAVAILABLE", "试衣图尚未生成。")
        return Response(job.image, media_type="image/jpeg")


@router.delete("/jobs/{job_id}", status_code=204, response_class=Response)
def release(request: Request, job_id: Identifier, x_tryon_token: Annotated[str, Header()] = ""):
    jobs = request.app.state.device_tryon_jobs
    with jobs.lock:
        job = jobs.get(job_id, x_tryon_token)
        if job.status in {"pending", "processing"}:
            fail(409, "TRYON_RUNNING", "试衣正在生成。")
        del jobs.jobs[job_id]
    return Response(status_code=204)
