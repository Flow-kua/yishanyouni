import hashlib
from pathlib import Path
from typing import Any, Callable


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

    def upload(self, local_path: Path, key: str | None = None) -> str:
        required = {
            "oss_endpoint": self.settings.oss_endpoint,
            "oss_bucket": self.settings.oss_bucket,
            "ali_ak_id": self.settings.ali_ak_id,
            "ali_ak_secret": self.settings.ali_ak_secret,
        }
        if any(not value for value in required.values()):
            names = "、".join(required)
            raise ValueError(f"OSS 配置不完整，{names} 均不能为空")

        local_path = Path(local_path)
        if key is None:
            digest = hashlib.sha256(local_path.read_bytes()).hexdigest()[:16]
            key = f"{digest}{local_path.suffix}"

        client = self.client_factory(self.settings)
        client.put_object_from_file(key, str(local_path))
        return client.sign_url("GET", key, TRYON_IMAGE_LINK_SECONDS, slash_safe=True)
