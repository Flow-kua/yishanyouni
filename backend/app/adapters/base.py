from pathlib import Path
from typing import Protocol


class RecognitionProvider(Protocol):
    """衣物属性识别：输入图片路径，输出属性建议（可空，空 = 未知）。

    返回 dict 字段与 schemas.Suggestions 对齐：name/category/color 为基础项；
    material/pattern/fit 为单值枚举；style/season/occasion 为多值列表；
    color_group 为标准色枚举。识别不出的字段给 None 或空列表。
    """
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

    def render(self, image_paths: list[Path], output_path: Path, reference_path: Path | None = None, gender: str = "female", categories: list[str] | None = None) -> None: ...


class StoryProvider(Protocol):
    """故事卡片生成：输入套装摘要、可用效果图、用户提示与卡片图输出路径，输出文字。

    生成已任务化（仿试衣）：D 建任务并轮询，本函数在后台任务中调用。
    card_image_path 由 D 预分配（图片未实现时为 None）；A 生成卡片图时写入该路径，
    D 负责注册 media。返回 dict 仅含 title/content 文字，图片不占返回字段。
    """
    provider: str
    is_mock: bool

    def generate(self, outfit_summary: dict, effect_images: list[Path], prompt: str, card_image_path: Path | None = None) -> dict: ...
