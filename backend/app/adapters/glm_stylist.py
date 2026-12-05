"""智谱文本模型 + 知乎来源 的穿搭建议实现。

生成建议用智谱 LLM（clothing_ids 只从有效衣橱里选）；来源用知乎 zhihu_search 填真实内容。
知乎 secret 未配置时 sources 返回空，绝不自造出处。
"""
import json
import time
from urllib import error as urlerror
from urllib import parse, request

GLM_API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions"

SYSTEM_PROMPT = (
    "你是穿搭助手。根据用户衣橱、已选衣物和需求给出搭配建议。"
    "衣橱里每行是「id: 名称（类别·颜色·属性）」，id 是唯一标识字符串。"
    "只输出一个 JSON 对象（不要解释、不要 markdown 代码块）："
    '{"content": "给用户的一句话建议", "clothing_ids": ["id1", "id2"], "reason": "推荐理由", "style": "风格关键词"}。'
    "clothing_ids 必须填你推荐衣物的 id，从衣橱列表原样复制（1-4 个），绝不能编造或填名称。"
)


def _attr_text(c):
    tags = [c.get("material"), c.get("fit")]
    tags += (c.get("style") or []) + (c.get("season") or []) + (c.get("occasion") or [])
    tags = [t for t in tags if t]
    extra = ("·" + "、".join(tags)) if tags else ""
    return f'{c.get("name", "")}（{c.get("category", "")}·{c.get("color", "")}{extra}）'


class GlmStylist:
    provider = "glm"
    is_mock = False

    def __init__(self, api_key, model="glm-4-flash", zhihu_secret="", zhihu_base="https://developer.zhihu.com"):
        self.api_key = api_key
        self.model = model
        self.zhihu_secret = zhihu_secret
        self.zhihu_url = zhihu_base.rstrip("/") + "/api/v1/content/zhihu_search"

    def respond(self, clothes, selected, text, history, mode):
        content, ids, reason, style = self._llm(clothes, selected, text, history, mode)
        sources = self._zhihu_sources(text) if self.zhihu_secret else []
        return {
            "content": content,
            "clothing_ids": ids,
            "reason": reason,
            "style": style,
            "sources": sources,
            "provider": self.provider,
            "is_mock": False,
        }

    def _llm(self, clothes, selected, text, history, mode):
        wardrobe = "\n".join(f'- {c["id"]}: {_attr_text(c)}' for c in clothes)
        hist = "\n".join(f'{m.get("role", "")}: {m.get("content", "")}' for m in (history or [])[-6:]) or "（无）"
        user_prompt = (
            f"衣橱（只能从这些 id 里选）：\n{wardrobe}\n"
            f"用户已选 id：{selected or '（未选）'}\n"
            f"用户需求：{text or '（未说明）'}\n"
            f"最近对话：\n{hist}\n"
            f"模式：{mode}（recommend=AI 主导推荐，chat=按用户提问回答）"
        )
        obj = self._parse_json(self._glm_call(SYSTEM_PROMPT, user_prompt))
        valid = {c["id"] for c in clothes}
        ids = [i for i in obj.get("clothing_ids", []) if i in valid]
        return obj.get("content", ""), ids, obj.get("reason", ""), obj.get("style", "")

    def _glm_call(self, system, user):
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": 0.2,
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
            raise RuntimeError(f"建议服务返回错误（HTTP {e.code}）") from e
        except urlerror.URLError as e:
            raise TimeoutError("建议服务连接超时，请重试") from e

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

    def _zhihu_sources(self, text):
        query = text.strip() or "穿搭"
        qs = parse.urlencode({"Query": query, "Count": 5})
        req = request.Request(
            f"{self.zhihu_url}?{qs}",
            headers={
                "Authorization": f"Bearer {self.zhihu_secret}",
                "X-Request-Timestamp": str(int(time.time())),
                "Content-Type": "application/json",
            },
            method="GET",
        )
        try:
            with request.urlopen(req, timeout=15) as resp:
                body = json.loads(resp.read().decode("utf-8"))
        except Exception:
            return []  # 知乎来源是锦上添花，失败就空，不影响主建议
        items = ((body or {}).get("Data") or {}).get("Items") or []
        return [{"title": it.get("Title", ""), "url": it.get("Url", "")} for it in items if it.get("Url")][:3]
