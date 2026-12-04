from pathlib import Path
from typing import Protocol


class RecognitionProvider(Protocol):
    provider: str
    is_mock: bool

    def recognize(self, image_path: Path) -> dict: ...


class StylistProvider(Protocol):
    provider: str
    is_mock: bool

    def respond(self, clothes: list[dict], selected: list[str], text: str, history: list[dict], mode: str) -> dict: ...


class TryOnProvider(Protocol):
    provider: str
    is_mock: bool

    def render(self, image_paths: list[Path], output_path: Path, reference_path: Path | None = None) -> None: ...
