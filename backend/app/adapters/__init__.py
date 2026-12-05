"""统一适配器接口；新增供应商时在注册表中登记，路由无需依赖 SDK。"""
from .ali_tryon import AliTryon
from .glm import GlmRecognition
from .glm_story import GlmStory
from .glm_stylist import GlmStylist
from .mock import MockRecognition, MockStory, MockStylist, MockTryOn


PROVIDER_REGISTRY = {
    "recognition": {
        "mock": lambda settings: MockRecognition(settings.recognition_fail),
        "glm": lambda settings: GlmRecognition(settings.recognition_api_key, settings.recognition_model),
    },
    "stylist": {
        "mock": lambda settings: MockStylist(),
        "glm": lambda settings: GlmStylist(settings.stylist_api_key, settings.stylist_model, settings.zhihu_access_secret, settings.zhihu_base_url),
    },
    "tryon": {
        "mock": lambda settings: MockTryOn(settings.tryon_fail),
        "aidge": lambda settings: AliTryon(settings),
    },
    "story": {
        "mock": lambda settings: MockStory(),
        "glm": lambda settings: GlmStory(settings.story_api_key, settings.story_model),
    },
}


def registered_provider_names(kind):
    return tuple(PROVIDER_REGISTRY[kind])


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
