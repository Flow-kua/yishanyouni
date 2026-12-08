import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from .adapters import providers, story_image_adapter
from .common import fail, ok, owned
from .config import ROOT, Settings
from .db import connect, initialize
from .routers import avatar, card_images, clothes, device_card_images, device_tryon, outfits, public_tryon, public_wardrobe, stories, story_generations, stylist, tryon
from .schemas import Envelope, ErrorEnvelope


def create_app(settings: Settings | None = None):
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app):
        initialize(settings)
        yield

    app = FastAPI(title="衣衫有你 API", version="1.0.0", lifespan=lifespan,
                  responses={status: {"model": ErrorEnvelope} for status in (400, 404, 409, 413, 415, 422, 500, 502, 504)},
                  description="本地单用户演示，支持保存衣物和故事。AI 服务默认使用 Mock。所有业务路径以 /api 开头。")
    app.state.settings = settings
    app.state.providers = providers(settings)
    # 记忆卡插画生成器：总开关关闭时为 None，接口会明确报错而不是静默降级到付费模型
    app.state.story_image = story_image_adapter(settings)
    app.state.device_tryon_jobs = device_tryon.DeviceTryOnJobs()

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        detail = exc.detail if isinstance(exc.detail, dict) else {"code": "HTTP_ERROR", "message": "请求无法完成"}
        return JSONResponse({"data": None, "message": detail["message"], "error": detail}, status_code=exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        fields = [{"field": ".".join(map(str, e["loc"])), "type": e["type"]} for e in exc.errors()]
        message = "提交内容不符合要求，请检查必填项、类别、长度和选择数量"
        return JSONResponse({"data": None, "message": message, "error": {"code": "VALIDATION_ERROR", "message": message, "fields": fields}}, status_code=422)

    @app.exception_handler(Exception)
    async def unexpected(request, exc):
        logging.getLogger("yishan").exception("请求处理失败")
        return JSONResponse({"data": None, "message": "服务暂时无法完成请求，请稍后重试", "error": {"code": "INTERNAL_ERROR"}}, status_code=500)

    @app.middleware("http")
    async def headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "same-origin"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/api/health", tags=["基础"], response_model=Envelope)
    def health():
        with connect(settings) as db:
            db.execute("SELECT 1").fetchone()
        return ok({
            "status": "ok",
            "mode": "local-single-user" if settings.enable_server_demo else "public-wardrobe",
            "providers": {"recognition": settings.recognition_provider, "stylist": settings.stylist_provider, "tryon": settings.tryon_provider, "story": settings.story_provider},
            "max_upload_mb": settings.max_upload_mb,
            "chat_rounds": settings.chat_rounds,
            "tryon_max_items": getattr(app.state.providers["tryon"], "max_items", None),
        })

    def media(ref: str):
        with connect(settings) as db:
            record = owned(db, "media", ref)
        path = settings.media_dir / record["filename"]
        if not path.is_file() or path.resolve().parent != settings.media_dir.resolve():
            fail(404, "NOT_FOUND", "图片不存在")
        return FileResponse(path, media_type=record["mime"])

    app.include_router(public_wardrobe.router, default_response_class=JSONResponse)
    app.include_router(public_tryon.router, default_response_class=JSONResponse)
    app.include_router(device_tryon.router, default_response_class=JSONResponse)
    app.include_router(device_card_images.router, default_response_class=JSONResponse)
    if settings.enable_server_demo:
        app.add_api_route("/api/media/{ref}", media, methods=["GET"], tags=["图片"])
        for router in (avatar.router, clothes.router, outfits.router, stories.router, story_generations.router, card_images.router, stylist.router, tryon.router):
            app.include_router(router, default_response_class=JSONResponse)

    # 构建后的 React 由后端同源提供；开发模式由 Vite 代理 /api。
    dist = ROOT / "frontend" / "dist"
    if dist.is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str):
        if path == "api" or path.startswith("api/"):
            fail(404, "NOT_FOUND", "接口不存在")
        if not (dist / "index.html").is_file():
            fail(404, "FRONTEND_NOT_BUILT", "请先构建前端，或使用 Vite 开发地址")
        return FileResponse(dist / "index.html")

    return app


app = create_app()
