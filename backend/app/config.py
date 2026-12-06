import os
from dataclasses import dataclass, field
from pathlib import Path

from .adapters import registered_provider_names

ROOT = Path(__file__).resolve().parents[2]


@dataclass
class Settings:
    data_dir: Path = field(default_factory=lambda: Path(os.getenv("YISHAN_DATA_DIR", str(ROOT / "data"))).resolve())
    max_upload_mb: int = field(default_factory=lambda: int(os.getenv("YISHAN_MAX_UPLOAD_MB", "8")))
    chat_rounds: int = field(default_factory=lambda: int(os.getenv("YISHAN_CHAT_ROUNDS", "5")))
    recognition_provider: str = field(default_factory=lambda: os.getenv("YISHAN_RECOGNITION_PROVIDER", "mock"))
    recognition_api_key: str = field(default_factory=lambda: os.getenv("YISHAN_RECOGNITION_API_KEY", ""))
    recognition_model: str = field(default_factory=lambda: os.getenv("YISHAN_RECOGNITION_MODEL", "glm-4v-flash"))
    stylist_provider: str = field(default_factory=lambda: os.getenv("YISHAN_STYLIST_PROVIDER", "mock"))
    stylist_api_key: str = field(default_factory=lambda: os.getenv("YISHAN_STYLIST_API_KEY", ""))
    stylist_model: str = field(default_factory=lambda: os.getenv("YISHAN_STYLIST_MODEL", "glm-4-flash"))
    zhihu_access_secret: str = field(default_factory=lambda: os.getenv("YISHAN_ZHIHU_ACCESS_SECRET", ""))
    zhihu_base_url: str = field(default_factory=lambda: os.getenv("YISHAN_ZHIHU_BASE_URL", "https://developer.zhihu.com"))
    tryon_provider: str = field(default_factory=lambda: os.getenv("YISHAN_TRYON_PROVIDER", "mock"))
    tryon_api_key: str = field(default_factory=lambda: os.getenv("YISHAN_TRYON_API_KEY", ""))
    tryon_endpoint: str = field(default_factory=lambda: os.getenv("YISHAN_TRYON_ENDPOINT", "https://aidge.cn-beijing.aliyuncs.com"))
    tryon_model_template_url_female: str = field(default_factory=lambda: os.getenv("YISHAN_TRYON_MODEL_TEMPLATE_URL_FEMALE", "https://img.alicdn.com/imgextra/i3/O1CN01WnnddcLmEcG2XrKe_!!6000000001388-2-tps-1254-1254.png"))
    tryon_model_template_url_male: str = field(default_factory=lambda: os.getenv("YISHAN_TRYON_MODEL_TEMPLATE_URL_MALE", "https://img.alicdn.com/imgextra/i4/O1CN01brHEQnYMiNH2XrKe_!!6000000004661-2-tps-1254-1254.png"))
    story_provider: str = field(default_factory=lambda: os.getenv("YISHAN_STORY_PROVIDER", "mock"))
    story_api_key: str = field(default_factory=lambda: os.getenv("YISHAN_STORY_API_KEY", ""))
    story_model: str = field(default_factory=lambda: os.getenv("YISHAN_STORY_MODEL", "glm-4-flash"))
    recognition_fail: bool = field(default_factory=lambda: os.getenv("YISHAN_MOCK_RECOGNITION_FAIL", "0") == "1")
    tryon_fail: bool = field(default_factory=lambda: os.getenv("YISHAN_MOCK_TRYON_FAIL", "0") == "1")
    oss_endpoint: str = field(default_factory=lambda: os.getenv("YISHAN_OSS_ENDPOINT", ""))
    oss_bucket: str = field(default_factory=lambda: os.getenv("YISHAN_OSS_BUCKET", ""))
    ali_ak_id: str = field(default_factory=lambda: os.getenv("YISHAN_ALI_AK_ID", ""))
    ali_ak_secret: str = field(default_factory=lambda: os.getenv("YISHAN_ALI_AK_SECRET", ""))

    def __post_init__(self):
        if not 1 <= self.max_upload_mb <= 20 or not 1 <= self.chat_rounds <= 20:
            raise ValueError("图片限制须为 1–20 MB，对话范围须为 1–20 轮")
        for field_name in ("recognition_provider", "stylist_provider", "tryon_provider", "story_provider"):
            kind = field_name.removesuffix("_provider")
            provider = getattr(self, field_name)
            available = registered_provider_names(kind)
            if provider not in available:
                values = ", ".join(available) or "（无）"
                raise ValueError(f"{field_name}={provider!r} 未登记；可用值：{values}")
        if self.recognition_provider == "glm" and not self.recognition_api_key:
            raise ValueError("使用 glm 识别需要配置 YISHAN_RECOGNITION_API_KEY")
        if self.stylist_provider == "glm" and not self.stylist_api_key:
            raise ValueError("使用 glm 建议需要配置 YISHAN_STYLIST_API_KEY")
        if self.tryon_provider == "aidge" and not self.tryon_api_key:
            raise ValueError("使用 aidge 试衣需要配置 YISHAN_TRYON_API_KEY")
        if self.story_provider == "glm" and not self.story_api_key:
            raise ValueError("使用 glm 故事需要配置 YISHAN_STORY_API_KEY")

    @property
    def media_dir(self):
        return self.data_dir / "media"

    @property
    def db_path(self):
        return self.data_dir / "yishan.sqlite3"


OWNER = "local-demo"
