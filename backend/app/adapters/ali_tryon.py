"""阿里云 AiTryOn 虚拟试穿实现（电商经营助手 Aidge）。

render()：本地衣服图 → OSS 临时签名 URL → AiTryOn（官方模特模板 + 衣服图）→ 结果图存 output_path。
规则：单次 ≤6 件；多件试穿先合成 ≤2 张白底拼图。
"""
import hashlib
import json
import tempfile
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from urllib import error as urlerror
from urllib import request

from PIL import Image, ImageOps

from ..oss import OSSUploader

REQUEST_TIMEOUT = 120

# 项目衣橱分类 → AiTryOn ClothType；配饰/其他不映射，交给 AI 自动识别
CATEGORY_TO_CLOTH_TYPE = {
    "上衣": "tops",
    "下装": "bottoms",
    "鞋": "shoes",
    "帽子": "hats",
    "外套": "outerwear",
    "连衣裙": "dresses",
    "袜子": "socks",
}


def _thumb(p):
    with Image.open(p) as im:
        return ImageOps.contain(im.convert("RGB"), (600, 800))


class AliTryon:
    provider = "aidge"
    is_mock = False
    max_items = 6

    def __init__(self, settings):
        self.api_key = settings.tryon_api_key
        self.endpoint = (settings.tryon_endpoint or "https://aidge.cn-shanghai.aliyuncs.com").rstrip("/")
        self.model_template_female = settings.tryon_model_template_url_female
        self.model_template_male = settings.tryon_model_template_url_male
        self.uploader = OSSUploader(settings)

    def render(self, image_paths, output_path, reference_path=None, gender="female", categories=None):
        self._render(image_paths, output_path, gender, categories, self.uploader.upload)

    def render_temporary(self, image_paths, output_path, *, gender, categories):
        with self.uploader.temporary_uploads() as upload:
            self._render(image_paths, output_path, gender, categories, upload)

    def _render(self, image_paths, output_path, gender, categories, upload):
        template = self.model_template_male if gender == "male" else self.model_template_female
        if not template:
            raise RuntimeError("未配置模特模板 URL")
        paths = list(image_paths)
        if len(paths) > self.max_items:
            raise ValueError(f"试衣最多支持 {self.max_items} 件衣物")
        cloth_urls = self._cloth_urls(paths, upload)
        cloth_type = self._cloth_type(categories)
        payload = {
            "ModelImageUrl": template,
            "ClothImageUrl": ",".join(cloth_urls),
            "Resolution": "1K",
            "TryonType": "multitryon" if len(paths) > 1 else "singletryon",
            "Mode": "lite",
        }
        if cloth_type:
            payload["ClothType"] = cloth_type
        self._download(self._call(payload), output_path)

    def _cloth_type(self, categories):
        types = []
        for c in (categories or []):
            t = CATEGORY_TO_CLOTH_TYPE.get(c)
            if t and t not in types:
                types.append(t)
        return ",".join(types)

    def _cloth_urls(self, paths, upload):
        # 多件试穿 ≤2 张图：≤2 件逐张上传，>2 件合成 2 张白底拼图。
        if len(paths) <= 2:
            return [upload(p) for p in paths]
        half = (len(paths) + 1) // 2
        return [self._upload_collage(paths[:half], upload), self._upload_collage(paths[half:], upload)]

    def _upload_collage(self, paths, upload):
        thumbs = [_thumb(p) for p in paths]
        w = sum(t.width for t in thumbs) + 20 * (len(thumbs) + 1)
        h = max(t.height for t in thumbs) + 40
        canvas = Image.new("RGB", (w, h), "white")
        x = 20
        for t in thumbs:
            canvas.paste(t, (x, 20))
            x += t.width + 20
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as f:
            canvas.save(f.name, "JPEG", quality=90)
            tmp = Path(f.name)
        try:
            return upload(tmp)
        finally:
            tmp.unlink(missing_ok=True)

    def _call(self, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        req = request.Request(
            f"{self.endpoint}/",
            data=body,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Accept": "application/json",
                "Content-Type": "application/json",
                "x-acs-action": "AiTryOn",
                "x-acs-version": "2026-04-28",
                "x-acs-date": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "x-acs-signature-nonce": uuid.uuid4().hex,
                "x-acs-content-sha256": hashlib.sha256(body).hexdigest(),
            },
            method="POST",
        )
        try:
            with request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
                raw = resp.read().decode("utf-8")
        except urlerror.HTTPError as e:
            raise RuntimeError(f"试衣服务返回错误（HTTP {e.code}）") from e
        except urlerror.URLError as e:
            raise TimeoutError("试衣服务连接超时，请重试") from e
        if raw.lstrip().startswith("<"):
            root = ET.fromstring(raw)
            success = root.findtext("Success") == "true"
            message = root.findtext("Message") or root.findtext("Code")
            url = root.findtext("./Data/ImageUrl")
        else:
            result = json.loads(raw)
            success = result.get("Success") is True
            message = result.get("Message") or result.get("Code")
            url = (result.get("Data") or {}).get("ImageUrl")
        if not success:
            raise RuntimeError(f"试衣失败：{message or '服务返回失败'}")
        if not url:
            raise RuntimeError("试衣未返回结果图")
        return url

    def _download(self, url, output_path):
        req = request.Request(url, headers={"User-Agent": "yishan/1.0"})
        with request.urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
            Path(output_path).write_bytes(resp.read())
