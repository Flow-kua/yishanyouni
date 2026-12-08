"""本机套装的临时插画任务，成图由浏览器领取并保存。"""

import io
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, File, Form, Header, Request, UploadFile
from fastapi.responses import Response

from ..card_image import card_references, download_card, render_card, reserve_device_card
from ..common import fail, ok
from . import device_tryon

router = APIRouter(prefix="/api/device-card-images", tags=["本机记忆卡插画"])


@router.post("/jobs", status_code=202)
def start(
    request: Request,
    background: BackgroundTasks,
    files: Annotated[list[UploadFile], File()],
    character: Annotated[Literal["niannian", "xiaoshan"], Form()],
    x_device_tryon: Annotated[Literal["1"], Header()],
    clothes: Annotated[str, Form(max_length=200)] = "",
):
    settings = request.app.state.settings
    adapter = request.app.state.story_image
    if adapter is None:
        fail(503, "CARD_IMAGE_DISABLED", "服务端尚未启用水彩插画，可以改用本机拼贴卡。")
    if not 1 <= len(files) <= 3:
        fail(422, "INVALID_CARD_IMAGES", "请选择一张试衣图或最多三件衣物照片。")
    try:
        card_references(settings, character)
    except RuntimeError:
        fail(503, "CARD_REFERENCES_MISSING", "服务端缺少角色参考图，可以改用本机拼贴卡。")

    images = device_tryon.read_images(files, settings.max_upload_mb * 1024 * 1024)
    jobs = request.app.state.device_tryon_jobs
    job_id, job = jobs.add()

    def render():
        with reserve_device_card(settings):
            paths = [io.BytesIO(image) for image in images]
            url = render_card(settings, adapter, character, clothes or "简约日常穿搭", paths)
            return device_tryon.jpeg(io.BytesIO(download_card(url)))

    background.add_task(jobs.execute_image, job_id, job, render, "水彩插画")
    return ok({"id": job_id, "token": job.token})


router.add_api_route("/jobs/{job_id}", device_tryon.detail, methods=["GET"])
router.add_api_route("/jobs/{job_id}/image", device_tryon.image, methods=["GET"], response_class=Response)
router.add_api_route("/jobs/{job_id}", device_tryon.release, methods=["DELETE"], status_code=204, response_class=Response)
