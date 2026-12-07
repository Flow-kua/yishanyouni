"""记忆卡插画接口测试：全程不触网，用桩替换 QwenImage。

验证点：
- 总开关关闭时不静默降级，返回明确错误并落 failed 状态；
- 正常路径产出 story.image_url 且 media 可读；
- 角色按试衣性别判定，衣物文本来自真实 outfit 单品；
- 预算用尽返回 429，且不调用 adapter。
"""
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.db import now, uid
from app.main import create_app
from conftest import garment, outfit


class FakeImage:
    provider = "fake-image"
    is_mock = True

    def __init__(self, fail=False):
        self.fail = fail
        self.calls = []

    def render(self, prompt, reference_images, *, size=None):
        self.calls.append({"prompt": prompt, "references": reference_images, "size": size})
        if self.fail:
            raise RuntimeError("额度已用尽，请到控制台确认")
        return "https://example.invalid/card.png"


def _fake_store(settings, url):
    """替换 OSS 下载：本地写一张图，返回新 media ref。"""
    ref = uid()
    Image.new("RGB", (64, 64), "beige").save(settings.media_dir / f"{ref}.png", "PNG")
    return ref


@pytest.fixture
def card_settings(tmp_path):
    return Settings(
        data_dir=tmp_path / "data",
        seed_demo_wardrobe=False,
        enable_server_demo=True,
        qwen_api_key="test-key",
        qwen_image_enabled=True,
        qwen_image_budget=10,
    )


@pytest.fixture
def card_client(card_settings, monkeypatch):
    refs = card_settings.data_dir / "card_refs"
    refs.mkdir(parents=True, exist_ok=True)
    for name in ("niannian.png", "xiaoshan.png", "fox_turn.png"):
        Image.new("RGB", (240, 360), "white").save(refs / name, "PNG")
    (card_settings.data_dir / "media").mkdir(parents=True, exist_ok=True)

    monkeypatch.setattr("app.card_image._store_remote_image", _fake_store)

    with TestClient(create_app(card_settings)) as client:
        yield client


def test_disabled_image_adapter_returns_explicit_error(client):
    """默认关闭：adapter 为 None，明确报错而不是静默降级到计费模型。"""
    assert client.app.state.story_image is None
    saved = outfit(client, key="card-disabled-0001")

    response = client.post(f"/api/card-images/{saved['id']}")
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "CARD_IMAGE_FAILED"

    detail = client.get(f"/api/outfits/{saved['id']}").json()["data"]
    assert detail["story"]["status"] == "failed"


def test_generate_writes_story_image_and_media(card_client):
    fake = FakeImage()
    card_client.app.state.story_image = fake
    top = garment(card_client, name="白色圆领短袖T恤")
    saved = outfit(card_client, ids=[top["id"]], key="card-happy-0001")

    response = card_client.post(f"/api/card-images/{saved['id']}")
    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["status"] == "ready"
    assert data["image_ref"]
    assert data["image_url"].startswith("/api/media/")
    assert len(fake.calls) == 1
    # 双参考图 + 真实衣物名称进 prompt
    assert len(fake.calls[0]["references"]) == 2
    assert "白色圆领短袖T恤" in fake.calls[0]["prompt"]

    media = card_client.get(data["image_url"])
    assert media.status_code == 200
    assert media.headers["content-type"] == "image/png"

    detail = card_client.get(f"/api/outfits/{saved['id']}").json()["data"]
    assert detail["story"]["status"] == "ready"
    assert detail["story"]["image_url"] == data["image_ref"]


def test_generate_auto_creates_story_when_missing(card_client):
    """直达生成场景：outfit 还没有 story 时接口自己建一条空 story。"""
    fake = FakeImage()
    card_client.app.state.story_image = fake
    saved = outfit(card_client, key="card-nostory-0001")

    from app.db import connect

    with connect(card_client.app.state.settings) as db:
        db.execute("DELETE FROM stories WHERE outfit_id=?", (saved["id"],))

    response = card_client.post(f"/api/card-images/{saved['id']}")
    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["story_id"]

    detail = card_client.get(f"/api/outfits/{saved['id']}").json()["data"]
    assert detail["story"]["id"] == data["story_id"]
    assert detail["story"]["status"] == "ready"
    # 空 story：标题正文留空，等用户补卡背日记
    assert detail["story"]["title"] == ""
    assert detail["story"]["content"] == ""


def test_character_follows_tryon_gender(card_client):
    fake = FakeImage()
    card_client.app.state.story_image = fake
    saved = outfit(card_client, key="card-gender-0001")

    from app.db import connect

    settings = card_client.app.state.settings
    with connect(settings) as db:
        media_ref = uid()
        Image.new("RGB", (64, 64), "white").save(settings.media_dir / f"{media_ref}.png", "PNG")
        db.execute(
            "INSERT OR IGNORE INTO media (id,owner_id,filename,mime,created_at,claimed) VALUES (?,?,?,?,?,1)",
            (media_ref, "local-demo", f"{media_ref}.png", "image/png", now()),
        )
        task_id = uid()
        db.execute(
            "INSERT INTO tryon_tasks (id,owner_id,outfit_id,status,provider,is_mock,result_ref,gender,created_at,updated_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?)",
            (task_id, "local-demo", saved["id"], "succeeded", "fake-tryon", 1, media_ref, "male", now(), now()),
        )

    response = card_client.post(f"/api/card-images/{saved['id']}")
    assert response.status_code == 200, response.text
    assert response.json()["data"]["character"] == "xiaoshan"
    assert "黑色蓬松短发" in fake.calls[0]["prompt"]


def test_budget_exhausted_returns_429_without_calling_adapter(card_client):
    """额度上限：直接 429，adapter 一次都不许调（防止误耗付费额度）。"""
    fake = FakeImage()
    card_client.app.state.story_image = fake
    card_client.app.state.settings.qwen_image_budget = 0
    saved = outfit(card_client, key="card-budget-0001")

    response = card_client.post(f"/api/card-images/{saved['id']}")
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "IMAGE_BUDGET_EXHAUSTED"
    assert fake.calls == []


def test_adapter_failure_marks_story_failed(card_client):
    card_client.app.state.story_image = FakeImage(fail=True)
    saved = outfit(card_client, key="card-fail-0001")

    response = card_client.post(f"/api/card-images/{saved['id']}")
    assert response.status_code == 502
    detail = card_client.get(f"/api/outfits/{saved['id']}").json()["data"]
    assert detail["story"]["status"] == "failed"
    assert detail["story"]["image_url"] is None


def test_missing_ref_images_reports_clearly(card_client, card_settings):
    card_client.app.state.story_image = FakeImage()
    saved = outfit(card_client, key="card-noref-0001")
    (card_settings.data_dir / "card_refs" / "niannian.png").unlink()

    response = card_client.post(f"/api/card-images/{saved['id']}")
    assert response.status_code == 502
    assert "缺少参考图" in response.json()["error"]["message"]
