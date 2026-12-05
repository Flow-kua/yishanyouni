"""统一适配器接口；新增供应商时在 factory 中注册，路由无需依赖 SDK。"""
from .mock import MockRecognition, MockStory, MockStylist, MockTryOn


def providers(settings):
    return {
        "recognition": MockRecognition(settings.recognition_fail),
        "stylist": MockStylist(),
        "tryon": MockTryOn(settings.tryon_fail),
        "story": MockStory(),
    }
