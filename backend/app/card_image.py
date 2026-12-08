"""记忆卡插画生成服务：把一套 Outfit 变成一张「念念/小山 + 刘看山」水彩主插画。

流程：取人物参考 → 取该套装试衣结果图（衣物唯一权威）→ 本地拼 composite →
调 qwen-image 生成 → 下载 OSS 临时 URL 转存 media → 返回 media ref。

铁律：
- 只用有免费额度的模型；adapter 为 None（总开关关闭/无 Key）时直接报错，不降级计费；
- 预算锁：DB 累计出图数达到上限即拒绝，避免击穿；
- 参考图绝不喂真人照片，只喂插画/三视图。
"""
import base64
import io
import urllib.request
from contextlib import contextmanager
from pathlib import Path

from PIL import Image

from .common import fail, outfit_view
from .config import OWNER
from .db import connect, uid

CARD_SIDE = 1024
BUILT_IN_REFERENCES = Path(__file__).with_name("card_refs")

PROMPT = (
    "手绘水彩儿童穿搭插画，米白色水彩纸纹理背景。画面中只有一个小孩和一只宠物。"
    "小孩严格保持参考图左侧人物的长相、发型、发色与发饰：{traits}，{pose}。"
    "小孩穿着参考图右侧的衣服并严格还原颜色与款式：{clothes}，搭配简约鞋袜。"
    "小孩脚边有一只北极狐刘看山：全身纯白色皮毛、黑色小鼻子、黑色四肢末端、白色蓬松大尾巴，"
    "绝不是橘色狐狸，它穿着这套衣服的迷你同款。背景：{scene}。"
    "构图居中留白，画面干净温馨，无任何文字。"
)

CHARACTERS = {
    "niannian": {"traits": "栗棕色蓬松长卷发、齐刘海、米色小蝴蝶发卡的小女孩", "ref": "niannian.png"},
    "xiaoshan": {"traits": "黑色蓬松短发、棕色眼睛、脸颊微红的小男孩", "ref": "xiaoshan.png"},
}
POSE = "双手背在身后歪头微笑"
SCENE = "雪原极光"


def _fit(image, box):
    width, height = box
    scale = min(width / image.width, height / image.height)
    return image.resize((max(1, int(image.width * scale)), max(1, int(image.height * scale))), Image.LANCZOS)


def _composite(person_path, clothing_paths):
    """左半人物 + 右半衣物，白底 1024 方图（与已验证方案一致）。"""
    canvas = Image.new("RGB", (CARD_SIDE, CARD_SIDE), "white")
    person = _fit(Image.open(person_path).convert("RGB"), (CARD_SIDE // 2 - 40, CARD_SIDE - 60))
    canvas.paste(person, (20, (CARD_SIDE - person.height) // 2))
    if clothing_paths:
        slot = (CARD_SIDE - 40) // len(clothing_paths)
        for index, path in enumerate(clothing_paths):
            item = _fit(Image.open(path).convert("RGB"), (CARD_SIDE // 2 - 40, slot - 20))
            x = CARD_SIDE // 2 + 20 + (CARD_SIDE // 2 - 40 - item.width) // 2
            y = 20 + index * slot + (slot - 20 - item.height) // 2
            canvas.paste(item, (x, y))
    return canvas


def _data_uri(image):
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


def _generated_count(db):
    row = db.execute(
        "SELECT COUNT(*) AS n FROM stories WHERE owner_id=? AND image_url IS NOT NULL", (OWNER,)
    ).fetchone()
    local_count = db.execute("SELECT used FROM device_card_budget WHERE id=1").fetchone()
    return row["n"] + local_count["used"]


@contextmanager
def reserve_device_card(settings):
    with connect(settings) as db:
        db.execute("BEGIN IMMEDIATE")
        if _generated_count(db) >= settings.qwen_image_budget:
            fail(429, "IMAGE_BUDGET_EXHAUSTED", "记忆卡插画额度已用完，可以改用拼贴卡。")
        db.execute("UPDATE device_card_budget SET used=used+1 WHERE id=1")
    try:
        yield
    except Exception:
        with connect(settings) as db:
            db.execute("UPDATE device_card_budget SET used=used-1 WHERE id=1")
        raise


def generate_card_image(settings, adapter, outfit_id, character=None):
    """生成并转存插画，返回 (media_ref, character)。失败抛 RuntimeError / HTTPException。"""
    if adapter is None:
        raise RuntimeError("插画生成未启用（YISHAN_QWEN_IMAGE_ENABLED=0 或缺少 Key）")

    with connect(settings) as db:
        outfit = outfit_view(db, outfit_id)
        task = outfit.get("tryon_task") or {}
        if character is None:
            character = "xiaoshan" if task.get("gender") == "male" else "niannian"
        if character not in CHARACTERS:
            fail(422, "BAD_CHARACTER", "角色只能是 niannian 或 xiaoshan")
        if _generated_count(db) >= settings.qwen_image_budget:
            fail(429, "IMAGE_BUDGET_EXHAUSTED", "今日灵感额度已用完，收藏栏仍可正常浏览")

        # 衣物参考：优先该套装最近一次真实试衣结果，其次回落到单品平铺图
        clothing_paths = []
        tryon = db.execute(
            """SELECT m.filename FROM tryon_tasks t JOIN media m ON m.id=t.result_ref
               WHERE t.outfit_id=? AND t.owner_id=? AND t.status='succeeded' AND t.result_ref IS NOT NULL
               ORDER BY t.created_at DESC LIMIT 1""",
            (outfit_id, OWNER),
        ).fetchone()
        if tryon:
            clothing_paths.append(settings.media_dir / tryon["filename"])
        else:
            for item in outfit["items"][:3]:
                row = db.execute("SELECT filename FROM media WHERE id=?", (item["image_ref"],)).fetchone()
                if row:
                    clothing_paths.append(settings.media_dir / row["filename"])
        clothes_text = "、".join(item["name"] for item in outfit["items"]) or "简约日常穿搭"

    remote_url = render_card(settings, adapter, character, clothes_text, clothing_paths)
    return _store_remote_image(settings, remote_url), character


def card_references(settings, character):
    ref_dir = settings.data_dir / "card_refs"

    def resolve(name):
        custom = ref_dir / name
        if custom.is_file():
            return custom
        bundled = BUILT_IN_REFERENCES / name
        if bundled.is_file():
            return bundled
        raise RuntimeError(f"缺少参考图：{name}")

    return resolve(CHARACTERS[character]["ref"]), resolve("fox_turn.png")


def render_card(settings, adapter, character, clothes_text, clothing_paths):
    person_ref, fox_ref = card_references(settings, character)
    composite = _composite(person_ref, clothing_paths)
    prompt = PROMPT.format(
        traits=CHARACTERS[character]["traits"], pose=POSE, clothes=clothes_text, scene=SCENE,
    )
    references = [_data_uri(composite), _data_uri(Image.open(fox_ref).convert("RGB"))]

    return adapter.render(prompt, references)


def _store_remote_image(settings, url):
    """OSS 临时 URL 必须立即下载转存，否则会过期。"""
    ref = uid()
    filename = f"{ref}.png"
    (settings.media_dir / filename).write_bytes(download_card(url))
    return ref


def download_card(url):
    limit = 20 * 1024 * 1024
    try:
        with urllib.request.urlopen(urllib.request.Request(url), timeout=180) as response:
            data = response.read(limit + 1)
    except Exception as error:
        raise RuntimeError(f"插画下载失败：{error}") from error
    if not data or len(data) > limit:
        raise RuntimeError("插画文件大小超出限制")
    return data
