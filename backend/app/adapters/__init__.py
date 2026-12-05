"""统一适配器接口；新增供应商时在注册表中登记，路由无需依赖 SDK。"""
from .mock import MockRecognition, MockStory, MockStylist, MockTryOn


PROVIDER_REGISTRY = {
    "recognition": {
        "mock": lambda settings: MockRecognition(settings.recognition_fail),
    },
    "stylist": {
        "mock": lambda settings: MockStylist(),
    },
    "tryon": {
        "mock": lambda settings: MockTryOn(settings.tryon_fail),
    },
    "story": {
        "mock": lambda settings: MockStory(),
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
