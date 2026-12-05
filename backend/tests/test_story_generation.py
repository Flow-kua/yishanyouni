from fastapi.testclient import TestClient
from PIL import Image
import pytest

from app.db import connect, initialize, now, uid
from app.main import create_app
from conftest import garment, outfit


class FakeStory:
    provider = "fake-story"
    is_mock = True

    def __init__(self, fail=False, write_card=False):
        self.fail = fail
        self.write_card = write_card
        self.calls = []

    def generate(self, outfit_summary, effect_images, prompt, card_image_path=None):
        self.calls.append((outfit_summary, effect_images, prompt, card_image_path))
        if self.fail:
            raise RuntimeError("provider secret should not be returned")
        if self.write_card:
            Image.new("RGB", (320, 180), "white").save(card_image_path, "PNG")
        return {"title": "一日穿搭记", "content": "今天的衣着让普通的一天有了轻盈的节奏。"}


def story_provider(client, **kwargs):
    provider = FakeStory(**kwargs)
    client.app.state.providers["story"] = provider
    return provider


def test_create_generation_polls_to_success_and_adopt_writes_story(client):
    provider = story_provider(client)
    saved_outfit = outfit(client)
    sid = saved_outfit["story"]["id"]

    response = client.post(f"/api/stories/{sid}/generations")
    assert response.status_code == 202
    generation = response.json()["data"]
    assert generation["status"] == "pending"
    assert generation["provider"] == "fake-story"

    result = client.get(f"/api/story-generations/{generation['id']}").json()["data"]
    assert result["status"] == "succeeded"
    assert result["title"] == "一日穿搭记"
    assert result["content"]
    assert provider.calls[0][2] == ""
    assert provider.calls[0][3] is not None
    assert result["card_image_ref"] is None
    assert result["card_image_url"] is None

    adopted = client.post(f"/api/stories/{sid}/adopt", json={"generation_id": generation["id"]})
    assert adopted.status_code == 200
    assert adopted.json()["data"]["title"] == result["title"]
    assert client.get(f"/api/stories/{sid}").json()["data"]["content"] == result["content"]


def test_generation_prompt_is_stripped_and_passed_to_provider(client):
    provider = story_provider(client)
    saved_outfit = outfit(client, key="story-generation-prompt")
    sid = saved_outfit["story"]["id"]

    response = client.post(f"/api/stories/{sid}/generations", json={"prompt": "  海边散步，写得轻快一些  "})

    assert response.status_code == 202
    assert provider.calls[0][2] == "海边散步，写得轻快一些"


def test_generation_prompt_is_limited_to_2000_characters(client):
    provider = story_provider(client)
    saved_outfit = outfit(client, key="story-generation-prompt-too-long")
    sid = saved_outfit["story"]["id"]

    response = client.post(f"/api/stories/{sid}/generations", json={"prompt": "x" * 2001})

    assert response.status_code == 422
    assert provider.calls == []


def test_adopting_wrong_story_or_non_succeeded_generation_is_rejected(client, settings):
    story_provider(client)
    first = outfit(client, key="story-generation-one")
    second = outfit(client, key="story-generation-two")
    generation_id = client.post(f"/api/stories/{first['story']['id']}/generations").json()["data"]["id"]
    assert client.post(f"/api/stories/{second['story']['id']}/adopt", json={"generation_id": generation_id}).status_code == 409

    pending_id = uid()
    with connect(settings) as db:
        timestamp = now()
        db.execute(
            "INSERT INTO story_generations VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (pending_id, "local-demo", second["story"]["id"], "pending", "fake-story", 1, None, None, None, None, timestamp, timestamp),
        )
    assert client.post(f"/api/stories/{second['story']['id']}/adopt", json={"generation_id": pending_id}).status_code == 409


def test_missing_story_provider_returns_502(client):
    del client.app.state.providers["story"]
    saved_outfit = outfit(client)
    sid = saved_outfit["story"]["id"]
    response = client.post(f"/api/stories/{sid}/generations")
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "STORY_PROVIDER_NOT_READY"


def test_generation_failure_keeps_story_and_manual_edit_works(client):
    provider = story_provider(client, fail=True)
    saved_outfit = outfit(client)
    sid = saved_outfit["story"]["id"]
    generation_id = client.post(f"/api/stories/{sid}/generations").json()["data"]["id"]
    failed = client.get(f"/api/story-generations/{generation_id}").json()["data"]
    assert failed["status"] == "failed"
    assert failed["error"] == "故事生成失败，请重试"
    assert "provider secret" not in failed["error"]
    assert client.get(f"/api/stories/{sid}").json()["data"]["title"] == ""

    manual = {"title": "手工记录", "content": "这段文字仍然可以编辑。", "date": "2026-12-03"}
    assert client.patch(f"/api/stories/{sid}", json=manual).status_code == 200
    assert client.get(f"/api/stories/{sid}").json()["data"]["content"] == manual["content"]
    assert provider.calls


def test_story_generation_registers_written_card_image_and_media_endpoint_works(client, settings):
    provider = story_provider(client, write_card=True)
    saved_outfit = outfit(client, key="story-generation-card-image")
    sid = saved_outfit["story"]["id"]
    generation_id = client.post(f"/api/stories/{sid}/generations").json()["data"]["id"]

    result = client.get(f"/api/story-generations/{generation_id}").json()["data"]

    assert result["status"] == "succeeded"
    assert result["card_image_ref"] == provider.calls[0][3].stem
    assert result["card_image_url"] == f"/api/media/{result['card_image_ref']}"
    media = client.get(result["card_image_url"])
    assert media.status_code == 200
    assert media.headers["content-type"] == "image/png"
    with connect(settings) as db:
        row = db.execute("SELECT filename, claimed FROM media WHERE id=?", (result["card_image_ref"],)).fetchone()
    assert dict(row) == {"filename": f"{result['card_image_ref']}.png", "claimed": 1}


def test_story_generation_without_card_image_keeps_ref_empty_and_registers_no_media(client, settings):
    provider = story_provider(client)
    saved_outfit = outfit(client, key="story-generation-no-card-image")
    sid = saved_outfit["story"]["id"]
    generation_id = client.post(f"/api/stories/{sid}/generations").json()["data"]["id"]

    result = client.get(f"/api/story-generations/{generation_id}").json()["data"]

    assert result["status"] == "succeeded"
    assert result["card_image_ref"] is None
    assert result["card_image_url"] is None
    with connect(settings) as db:
        media_count = db.execute("SELECT COUNT(*) FROM media WHERE id=?", (provider.calls[0][3].stem,)).fetchone()[0]
    assert media_count == 0


def test_story_generation_failure_leaves_no_card_media_residue(client, settings):
    provider = story_provider(client, fail=True)
    saved_outfit = outfit(client, key="story-generation-card-image-failure")
    sid = saved_outfit["story"]["id"]
    generation_id = client.post(f"/api/stories/{sid}/generations").json()["data"]["id"]

    result = client.get(f"/api/story-generations/{generation_id}").json()["data"]

    assert result["status"] == "failed"
    assert result["card_image_ref"] is None
    with connect(settings) as db:
        media_count = db.execute("SELECT COUNT(*) FROM media WHERE id=?", (provider.calls[0][3].stem,)).fetchone()[0]
    assert media_count == 0


def test_generation_timeout_marks_failed_without_exception_details(client):
    provider = story_provider(client)

    def timeout(*args, **kwargs):
        raise TimeoutError("provider secret timeout details")

    provider.generate = timeout
    saved_outfit = outfit(client, key="story-generation-timeout")
    sid = saved_outfit["story"]["id"]
    generation_id = client.post(f"/api/stories/{sid}/generations").json()["data"]["id"]

    failed = client.get(f"/api/story-generations/{generation_id}").json()["data"]

    assert failed["status"] == "failed"
    assert failed["error"] == "故事生成超时，请重试"
    assert "provider secret" not in failed["error"]


def test_initialize_marks_pending_story_generations_failed(client, settings):
    saved_outfit = outfit(client)
    generation_id = uid()
    timestamp = now()
    with connect(settings) as db:
        db.execute(
            "INSERT INTO story_generations VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (generation_id, "local-demo", saved_outfit["story"]["id"], "processing", "fake-story", 1, None, None, None, None, timestamp, timestamp),
        )

    initialize(settings)
    with TestClient(create_app(settings)) as restarted:
        result = restarted.get(f"/api/story-generations/{generation_id}").json()["data"]
        assert result["status"] == "failed"
        assert result["error"] == "服务重启中断了生成，请重试"
