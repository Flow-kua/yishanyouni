from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


class MockRecognition:
    provider = "mock"
    is_mock = True

    def __init__(self, fail=False):
        self.fail = fail

    def recognize(self, image_path: Path):
        if self.fail:
            raise RuntimeError("模拟识别暂不可用，可重试或手动填写")
        # 返回属性建议，字段与 schemas.Suggestions 对齐（基础 3 + 扩展 7，含 color_group）；全部可空，空 = 未知。
        # 模拟识别不分析图片内容，扩展属性一律置空，仅基础三项给出占位值。
        return {
            "name": "待命名衣物",
            "category": "其他",
            "color": "待填写",
            "material": None,
            "pattern": None,
            "style": [],
            "season": [],
            "occasion": [],
            "fit": None,
            "color_group": None,
            "notice": "模拟识别没有分析图片内容，请手动确认所有属性。",
        }


class MockStylist:
    provider = "mock"
    is_mock = True

    def respond(self, clothes, selected, text, history, mode):
        # 可解释的演示规则，不调用模型、不分析照片、不引用外部来源。
        chosen = [c for c in clothes if c["id"] in selected]
        categories = {c["category"] for c in chosen}
        for c in clothes:
            if c["category"] not in categories and len(chosen) < 4:
                chosen.append(c)
                categories.add(c["category"])
        ids = [c["id"] for c in chosen]
        names = "、".join(c["name"] for c in chosen)
        previous = next((m["content"] for m in reversed(history) if m["role"] == "user"), None)
        context = f"上一轮提到「{previous[:40]}」。" if previous else ""
        content = f"{context}关于「{text[:80]}」，可以先试试 {names}。这是一条按类别补齐的模拟建议，风格是否合适由你决定。" if names else "衣橱还是空的，先上传几件衣物，我们再一起组合。"
        if mode == "chat":
            content += f"当前保留你选的 {len(selected)} 件衣物；应用建议后才会调整选择。"
        return {"content": content, "clothing_ids": ids, "reason": "保留当前选择，并从衣橱按不同类别补齐；此为规则模拟。", "style": "日常灵感", "sources": [], "provider": self.provider, "is_mock": True}


class MockTryOn:
    provider = "mock"
    is_mock = True

    def __init__(self, fail=False):
        self.fail = fail

    def render(self, image_paths, output_path, reference_path=None, gender="female", categories=None):
        if self.fail:
            raise RuntimeError("模拟试衣失败，套装与故事已保留，请重试")
        columns = min(3, len(image_paths))
        rows = (len(image_paths) + columns - 1) // columns
        canvas = Image.new("RGB", (columns * 320, rows * 320 + 80), "#edf1ff")
        draw = ImageDraw.Draw(canvas)
        draw.text((20, 22), "MOCK / CLOTHING COLLAGE / NOT VIRTUAL TRY-ON", fill="#27356c", font_size=18)
        for i, path in enumerate(image_paths):
            with Image.open(path) as source:
                tile = ImageOps.contain(source.convert("RGB"), (288, 288))
            x, y = (i % columns) * 320, (i // columns) * 320 + 80
            canvas.paste(tile, (x + (320 - tile.width) // 2, y + (320 - tile.height) // 2))
        canvas.save(output_path, "PNG")


class MockStory:
    provider = "mock"
    is_mock = True

    def __init__(self, fail=False):
        self.fail = fail

    def generate(self, outfit_summary: dict, effect_images: list[Path], prompt: str, card_image_path: Path | None = None):
        if self.fail:
            raise RuntimeError("模拟故事生成暂不可用，可手动编辑故事卡片")
        # 规则生成的占位故事，不基于真实经历或图片内容，明确标记为模拟。
        # card_image_path 由 D 预分配（图片未实现时为 None）；Mock 不生成卡片图，忽略该参数。
        items = outfit_summary.get("items", []) if isinstance(outfit_summary, dict) else []
        names = "、".join(item.get("name", "") for item in items if item.get("name"))
        subject = names or "这套穿搭"
        title = f"{subject} 的故事"
        content = f"关于「{subject}」的模拟故事：这是一段规则生成的占位文案，并未基于真实经历，可自由编辑。"
        if prompt:
            content += f" 你补充的提示：「{prompt[:80]}」。"
        return {"title": title, "content": content}
