"""智谱 LLM 故事卡片生成实现。

generate()：根据套装摘要 + 用户提示，用 LLM 写穿搭故事（title/content）。
若传入 card_image_path，则用 PIL 拼一张卡片图（标题 + 可选效果图，不烧额外额度）。
"""
import json
from pathlib import Path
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
        result = {"title": (obj.get("title") or "")[:120], "content": (obj.get("content") or "")[:10000]}
        if card_image_path:
            self._write_card(card_image_path, result["title"], effect_images)
        return result

    def _write_card(self, card_image_path, title, effect_images):
        try:
            from PIL import Image, ImageDraw, ImageFont
        except ImportError:
            return  # 无 Pillow 则跳过卡片图
        W, H = 1024, 640
        img = Image.new("RGB", (W, H), "#f6f3fb")
        draw = ImageDraw.Draw(img)
        font = None
        bundled_font = Path(__file__).resolve().parents[3] / "frontend/public/assets/fonts/ZCOOLKuaiLe-Regular.ttf"
        for path in (bundled_font, Path("C:/Windows/Fonts/msyh.ttc"), Path("C:/Windows/Fonts/simhei.ttf"), Path("C:/Windows/Fonts/simsun.ttc")):
            if path.is_file():
                font = ImageFont.truetype(str(path), 44)
                break
        if font is None:
            font = ImageFont.load_default()
        bbox = draw.textbbox((0, 0), title, font=font)
        draw.text(((W - (bbox[2] - bbox[0])) // 2, 52), title, fill="#5b49c1", font=font)
        if effect_images:
            try:
                with Image.open(effect_images[0]) as e:
                    e = e.convert("RGB")
                    e.thumbnail((W - 160, H - 220))
                    img.paste(e, ((W - e.width) // 2, 170))
            except Exception:
                pass
        Path(card_image_path).parent.mkdir(parents=True, exist_ok=True)
        img.save(card_image_path, "PNG")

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
