"""通义万相 qwen-image 文生图适配器：生成记忆卡中央主插画。

设计要点：
- 双参考图（composite 人物+衣物 / 看山三视图）走 multimodal-generation 同步接口；
- 返回的是 OSS 临时 URL，调用方必须立即下载转存，不能直接入库；
- 免费额度耗尽时接口报错，这里只透传错误，绝不自动降级到任何计费模型。
"""
import json
from urllib import error as urlerror
from urllib import request
from urllib.parse import urlsplit

IMAGE_PATH = "/api/v1/services/aigc/multimodal-generation/generation"
DASHSCOPE = "https://dashscope.aliyuncs.com" + IMAGE_PATH
FREE_MODEL = "qwen-image-3.0"
FORBIDDEN_MODELS = {"qwen-image-2.0", "qwen-image-2.0-pro", "wan2.6-image", "wan2.6-t2i", "wan2.7-image"}


def image_endpoint(base_url):
    endpoint = urlsplit(base_url)
    host = endpoint.hostname or ""
    if endpoint.scheme == "https" and host.endswith(".maas.aliyuncs.com"):
        return f"https://{host}{IMAGE_PATH}"
    return DASHSCOPE


class QwenImage:
    provider = "qwen-image"
    is_mock = False

    def __init__(self, api_key, model=FREE_MODEL, *, endpoint=DASHSCOPE, timeout=240):
        self.api_key = api_key
        self.model = model
        self.endpoint = endpoint
        self.timeout = timeout

    def render(self, prompt, reference_images, *, size=None):
        """reference_images: data URI 列表（最多 2 张）。
        返回 OSS 临时 URL 字符串；失败抛 RuntimeError（不含自动降级）。
        """
        if self.model in FORBIDDEN_MODELS:
            raise RuntimeError(f"{self.model} 属于计费模型，需用户逐次批准后才能使用")
        if not self.api_key:
            raise RuntimeError("未配置 YISHAN_QWEN_API_KEY，无法生成插画")

        content = [{"image": item} for item in reference_images[:2]]
        content.append({"text": prompt})
        parameters = {"n": 1, "prompt_extend": False}
        if size:
            parameters["size"] = size
        payload = {
            "model": self.model,
            "input": {"messages": [{"role": "user", "content": content}]},
            "parameters": parameters,
        }

        api_request = request.Request(
            self.endpoint,
            data=json.dumps(payload).encode(),
            method="POST",
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
        )
        try:
            with request.urlopen(api_request, timeout=self.timeout) as response:
                body = json.load(response)
        except urlerror.HTTPError as error:
            detail = error.read().decode(errors="replace")[:300]
            raise RuntimeError(f"插画生成失败（HTTP {error.code}）：{detail}") from error
        except Exception as error:  # 网络/超时
            raise RuntimeError(f"插画生成失败：{error}") from error

        for choice in body.get("output", {}).get("choices", []):
            for item in choice.get("message", {}).get("content", []):
                if item.get("image"):
                    return item["image"]
        raise RuntimeError("插画生成失败：响应中没有图片")
