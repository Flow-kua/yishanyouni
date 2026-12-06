import json
from urllib import error, request


GLM_ENDPOINT = "https://open.bigmodel.cn/api/paas/v4/chat/completions"


class ProviderAuthenticationError(RuntimeError):
    pass


def complete(endpoint, api_key, payload, *, provider, service):
    if provider == "qwen":
        payload = {**payload, "enable_thinking": False, "response_format": {"type": "json_object"}}
    req = request.Request(
        endpoint,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except error.HTTPError as exc:
        if exc.code == 401 or (provider == "qwen" and exc.code == 403):
            name = "阿里云百炼" if provider == "qwen" else "智谱"
            raise ProviderAuthenticationError(f"{name} API Key 验证失败，请检查服务配置") from exc
        raise RuntimeError(f"{service}服务返回错误（HTTP {exc.code}）") from exc
    except error.URLError as exc:
        raise TimeoutError(f"{service}服务连接超时，请重试") from exc
    return body["choices"][0]["message"]["content"]
