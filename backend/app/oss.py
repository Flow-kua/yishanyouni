import hashlib
import logging
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Callable
from uuid import uuid4


TRYON_IMAGE_LINK_SECONDS = 600


class OSSUploader:
    def __init__(self, settings, client_factory: Callable[[Any], Any] | None = None):
        self.settings = settings
        self.client_factory = client_factory or self._default_client_factory

    @staticmethod
    def _default_client_factory(settings):
        try:
            import oss2
        except ImportError as exc:
            raise RuntimeError("未安装 oss2，请执行 pip install oss2") from exc

        region = settings.oss_endpoint.split(".")[0].removeprefix("oss-")
        auth = oss2.AuthV4(settings.ali_ak_id, settings.ali_ak_secret)
        return oss2.Bucket(auth, f"https://{settings.oss_endpoint}", settings.oss_bucket, region=region)

    def _client(self):
        required = {
            "oss_endpoint": self.settings.oss_endpoint,
            "oss_bucket": self.settings.oss_bucket,
            "ali_ak_id": self.settings.ali_ak_id,
            "ali_ak_secret": self.settings.ali_ak_secret,
        }
        if any(not value for value in required.values()):
            names = "、".join(required)
            raise ValueError(f"OSS 配置不完整，{names} 均不能为空")

        return self.client_factory(self.settings)

    def upload(self, local_path: Path, key: str | None = None) -> str:
        local_path = Path(local_path)
        client = self._client()
        if key is None:
            digest = hashlib.sha256(local_path.read_bytes()).hexdigest()[:16]
            key = f"{digest}{local_path.suffix}"

        client.put_object_from_file(key, str(local_path))
        return client.sign_url("GET", key, TRYON_IMAGE_LINK_SECONDS, slash_safe=True)

    @contextmanager
    def temporary_uploads(self):
        client = self._client()
        prefix = f"tryon-temp/{uuid4().hex}"
        uploads = {}

        # 先用空对象确认 OSS 允许删除这个路径下的文件。
        probe = f"{prefix}/probe"
        self._remove(client, probe, client.put_object(probe, b""))

        def upload(path):
            key = f"{prefix}/{uuid4().hex}{path.suffix}"
            uploads[key] = None
            uploads[key] = client.put_object_from_file(key, str(path))
            return client.sign_url("GET", key, TRYON_IMAGE_LINK_SECONDS, slash_safe=True)

        try:
            yield upload
        finally:
            for key, response in uploads.items():
                try:
                    self._remove(client, key, response)
                except Exception as exc:
                    logging.getLogger("yishan").error("试衣临时文件清理失败（%s）", type(exc).__name__)

    @staticmethod
    def _remove(client, key, response):
        version = getattr(response, "versionid", None)
        for attempt in range(3):
            try:
                client.delete_object(key, params={"versionId": version} if version else None)
                return
            except Exception as exc:
                if getattr(exc, "status", None) == 404:
                    return
                if attempt == 2 or getattr(exc, "status", None) == 403:
                    raise
