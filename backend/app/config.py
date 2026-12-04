import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


@dataclass
class Settings:
    data_dir: Path = field(default_factory=lambda: Path(os.getenv("YISHAN_DATA_DIR", str(ROOT / "data"))).resolve())
    max_upload_mb: int = field(default_factory=lambda: int(os.getenv("YISHAN_MAX_UPLOAD_MB", "8")))
    chat_rounds: int = field(default_factory=lambda: int(os.getenv("YISHAN_CHAT_ROUNDS", "5")))
    recognition_provider: str = field(default_factory=lambda: os.getenv("YISHAN_RECOGNITION_PROVIDER", "mock"))
    stylist_provider: str = field(default_factory=lambda: os.getenv("YISHAN_STYLIST_PROVIDER", "mock"))
    tryon_provider: str = field(default_factory=lambda: os.getenv("YISHAN_TRYON_PROVIDER", "mock"))
    story_provider: str = field(default_factory=lambda: os.getenv("YISHAN_STORY_PROVIDER", "mock"))
    recognition_fail: bool = field(default_factory=lambda: os.getenv("YISHAN_MOCK_RECOGNITION_FAIL", "0") == "1")
    tryon_fail: bool = field(default_factory=lambda: os.getenv("YISHAN_MOCK_TRYON_FAIL", "0") == "1")

    def __post_init__(self):
        if not 1 <= self.max_upload_mb <= 20 or not 1 <= self.chat_rounds <= 20:
            raise ValueError("图片限制须为 1–20 MB，对话范围须为 1–20 轮")
        if any(p != "mock" for p in (self.recognition_provider, self.stylist_provider, self.tryon_provider, self.story_provider)):
            raise ValueError("真实适配器尚未实现；当前仅支持 provider=mock")

    @property
    def media_dir(self):
        return self.data_dir / "media"

    @property
    def db_path(self):
        return self.data_dir / "yishan.sqlite3"


OWNER = "local-demo"
