"""统一适配器接口；新增供应商时在注册表中登记，路由无需依赖 SDK。"""
from .ali_tryon import AliTryon
from .glm import GlmRecognition
from .glm_story import GlmStory
from .glm_stylist import GlmStylist
from .mock import MockRecognition, MockStory, MockStylist, MockTryOn
from .qwen_image import QwenImage, image_endpoint


PROVIDER_REGISTRY = {
    "recognition": {
        "mock": lambda settings: MockRecognition(settings.recognition_fail),
        "glm": lambda settings: GlmRecognition(settings.recognition_api_key, settings.recognition_model),
        "qwen": lambda settings: GlmRecognition(
            settings.qwen_api_key, settings.qwen_vision_model, endpoint=settings.qwen_endpoint, provider="qwen",
        ),
    },
    "stylist": {
        "mock": lambda settings: MockStylist(),
        "glm": lambda settings: GlmStylist(settings.stylist_api_key, settings.stylist_model, settings.zhihu_access_secret, settings.zhihu_base_url),
        "qwen": lambda settings: GlmStylist(
            settings.qwen_api_key, settings.qwen_text_model, settings.zhihu_access_secret, settings.zhihu_base_url,
            endpoint=settings.qwen_endpoint, provider="qwen",
        ),
    },
    "tryon": {
        "mock": lambda settings: MockTryOn(settings.tryon_fail),
        "aidge": lambda settings: AliTryon(settings),
    },
    "story": {
        "mock": lambda settings: MockStory(),
        "glm": lambda settings: GlmStory(settings.story_api_key, settings.story_model),
        "qwen": lambda settings: GlmStory(
            settings.qwen_api_key, settings.qwen_text_model, endpoint=settings.qwen_endpoint, provider="qwen",
        ),
    },
}


def registered_provider_names(kind):
    return tuple(PROVIDER_REGISTRY[kind])


def story_image_adapter(settings):
    """记忆卡插画生成器：总开关关闭或缺 Key 时返回 None（前端降级为拼贴卡）。"""
    if not settings.qwen_image_enabled or not settings.qwen_api_key:
        return None
    return QwenImage(settings.qwen_api_key, settings.qwen_image_model, endpoint=image_endpoint(settings.qwen_base_url))


def providers(settings):
    configured = {
        "recognition": settings.recognition_provider,
        "stylist": settings.stylist_provider,
        "tryon": settings.tryon_provider,
        "story": settings.story_provider,
    }
    return {
        kind: PROVIDER_REGISTRY[kind][provider_name](settings)
        for kind, provider_name in configured.items()
    }
