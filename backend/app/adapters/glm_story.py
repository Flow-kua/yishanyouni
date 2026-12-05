"""智谱 LLM 故事卡片生成实现。

generate()：根据套装摘要 + 用户提示，用 LLM 写一段穿搭故事（title + content）。
卡片图暂未实现，card_image_path 恒忽略、结果不带图片。
"""
import json
from urllib import error as urlerror
from urllib import request

GLM_API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions"

SYSTEM_PROMPT = (
    "你是穿搭故事写手。根据用户的一套穿搭（衣物摘要 + 风格）和用户提示，写一段有温度、有画面感的穿搭故事。"
    "只输出一个 JSON 对象（不要解释、不要 markdown 代码块）："
    '{"title": "故事标题（20字内）", "content": "故事正文（200-400字）"}。'
    "不要编造用户未提供的经历，围绕这套穿搭本身展开。"
)


def _item_text(item):
    tags = [item.get("material"), item.get("fit")]
    tags += (item.get("style") or []) + (item.get("season") or []) + (item.get("occasion") or [])
    tags = [t for t in tags if t]
    extra = ("·" + "、".join(tags)) if tags else ""
    return f'{item.get("name", "")}（{item.get("category", "")}·{item.get("color", "")}{extra}）'


class GlmStory:
    provider = "glm"
    is_mock = False

    def __init__(self, api_key, model="glm-4-flash"):
        self.api_key = api_key
        self.model = model

    def generate(self, outfit_summary, effect_images, prompt, card_image_path=None):
        if not isinstance(outfit_summary, dict):
            outfit_summary = {}
        items = outfit_summary.get("items", []) or []
        style = outfit_summary.get("style", "") or ""
        item_text = "、".join(_item_text(i) for i in items) or "（衣橱为空）"
        user_prompt = (
            f"这套穿搭包含：{item_text}。\n"
            f"穿搭风格：{style or '（未说明）'}。\n"
            f"用户提示：{prompt or '（未提供）'}。\n"
            "请为这套穿搭写一个故事。"
        )
        obj = self._parse_json(self._glm_call(SYSTEM_PROMPT, user_prompt))
        return {"title": (obj.get("title") or "")[:120], "content": (obj.get("content") or "")[:10000]}

    def _glm_call(self, system, user):
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": 0.7,
        }
        req = request.Request(
            GLM_API_URL,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))["choices"][0]["message"]["content"]
        except urlerror.HTTPError as e:
            raise RuntimeError(f"故事生成返回错误（HTTP {e.code}）") from e
        except urlerror.URLError as e:
            raise TimeoutError("故事生成连接超时，请重试") from e

    def _parse_json(self, text):
        t = text.strip()
        if t.startswith("```"):
            t = t.strip("`")
            if t.startswith("json"):
                t = t[4:]
        try:
            return json.loads(t)
        except (json.JSONDecodeError, TypeError):
            return {}
