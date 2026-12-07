"""智谱 GLM-4V 衣物属性识别实现。

调用 open.bigmodel.cn 的视觉模型，把图片识别结果映射到冻结的 10 属性枚举。
识别不出的字段归一成 None / []，绝不编造枚举外的值。
"""
import base64
import json
import mimetypes
from pathlib import Path
from urllib import error as urlerror
from urllib import request

API_URL = "https://open.bigmodel.cn/api/paas/v4/chat/completions"

# 与 schemas.py 的枚举保持一致；这里做最终兜底校验。
CATEGORIES = ["上衣", "下装", "鞋", "帽子", "外套", "配饰", "袜子", "连衣裙", "其他"]
SUBCATEGORIES = ["长裤", "短裤", "短裙", "长裙", "手链", "项链", "腰带", "腿链", "脚链", "戒指"]
MATERIALS = ["棉", "牛仔", "羊毛", "丝绸", "皮革", "合成纤维", "针织", "亚麻", "麻", "羽绒", "金属", "珍珠", "水晶", "其他"]
PATTERNS = ["纯色", "条纹", "格纹", "印花", "拼接", "波点", "字母", "Logo", "刺绣", "其他"]
STYLES = ["休闲", "通勤", "运动", "街头", "正式", "复古", "甜美", "极简", "国风", "民族", "学院"]
SEASONS = ["春", "夏", "秋", "冬"]
OCCASIONS = ["日常", "通勤", "约会", "运动", "正式", "度假", "户外"]
FITS = ["修身", "合身", "宽松", "廓形", "直筒", "阔腿", "其他"]
COLOR_GROUPS = ["黑", "白", "灰", "红", "橙", "黄", "绿", "蓝", "紫", "棕", "粉", "多色"]

PROMPT = """你是一名服装图像识别助手。请分析这张衣物照片，只输出一个 JSON 对象（不要任何解释、不要 markdown 代码块），字段和取值规则如下，识别不出的字段填 null（多选字段填空数组 []）：

{
  "name": "简短名称，例如：白色衬衫",
  "category": "上衣/下装/鞋/帽子/外套/配饰/袜子/连衣裙/其他 之一",
  "sub_category": "长裤/短裤/短裙/长裙/手链/项链/腰带/腿链/脚链/戒指 之一（仅下装/配饰需要，其他类别填 null）",
  "color": "颜色自由描述",
  "color_group": "黑/白/灰/红/橙/黄/绿/蓝/紫/棕/粉/多色 之一",
  "material": "棉/牛仔/羊毛/丝绸/皮革/合成纤维/针织/亚麻/麻/羽绒/金属/珍珠/水晶/其他 之一",
  "pattern": "纯色/条纹/格纹/印花/拼接/波点/字母/Logo/刺绣/其他 之一",
  "style": ["休闲","通勤","运动","街头","正式","复古","甜美","极简","国风","民族","学院" 中的 0 到多个],
  "season": ["春","夏","秋","冬" 中的 0 到多个],
  "occasion": ["日常","通勤","约会","运动","正式","度假","户外" 中的 0 到多个],
  "fit": "修身/合身/宽松/廓形/直筒/阔腿/其他 之一"
}"""


def _one(value, allowed):
    return value if value in allowed else None


def _many(values, allowed):
    if not isinstance(values, list):
        return []
    out = []
    for v in values:
        if v in allowed and v not in out:
            out.append(v)
    return out


class GlmRecognition:
    provider = "glm"
    is_mock = False

    def __init__(self, api_key: str, model: str = "glm-4v-flash"):
        self.api_key = api_key
        self.model = model

    def recognize(self, image_path: Path) -> dict:
        image_path = Path(image_path)
        mime = mimetypes.guess_type(image_path.name)[0] or "image/jpeg"
        data_url = f"data:{mime};base64," + base64.b64encode(image_path.read_bytes()).decode("ascii")

        payload = {
            "model": self.model,
            "messages": [{
                "role": "user",
                "content": [
                    {"type": "image_url", "image_url": {"url": data_url}},
                    {"type": "text", "text": PROMPT},
                ],
            }],
            "temperature": 0.1,
        }
        req = request.Request(
            API_URL,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"},
            method="POST",
        )
        try:
            with request.urlopen(req, timeout=30) as resp:
                body = json.loads(resp.read().decode("utf-8"))
        except urlerror.HTTPError as e:
            raise RuntimeError(f"识别服务返回错误（HTTP {e.code}）") from e
        except urlerror.URLError as e:
            raise TimeoutError("识别服务连接超时，请重试") from e

        content = body["choices"][0]["message"]["content"]
        return self._parse(content)

    def _parse(self, content: str) -> dict:
        text = content.strip()
        if text.startswith("```"):
            text = text.strip("`")
            if text.startswith("json"):
                text = text[4:]
        try:
            obj = json.loads(text)
        except (json.JSONDecodeError, TypeError):
            obj = {}

        return {
            "name": (obj.get("name") or "待命名衣物")[:100],
            "category": _one(obj.get("category"), CATEGORIES) or "其他",
            "sub_category": _one(obj.get("sub_category"), SUBCATEGORIES),
            "color": (obj.get("color") or "待填写")[:100],
            "color_group": _one(obj.get("color_group"), COLOR_GROUPS),
            "material": _one(obj.get("material"), MATERIALS),
            "pattern": _one(obj.get("pattern"), PATTERNS),
            "style": _many(obj.get("style"), STYLES),
            "season": _many(obj.get("season"), SEASONS),
            "occasion": _many(obj.get("occasion"), OCCASIONS),
            "fit": _one(obj.get("fit"), FITS),
            "notice": "已由视觉模型自动识别，请核对后保存。",
        }
