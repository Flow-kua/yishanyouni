import json
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from urllib.error import HTTPError

import pytest
from fastapi.testclient import TestClient

from app.adapters.ali_tryon import AliTryon
from app.adapters.glm import GlmRecognition
from app.adapters.glm_story import GlmStory
from app.adapters.glm_stylist import GlmStylist
from app.db import connect, now, uid
from app.config import Settings
from app.main import create_app
from conftest import garment, image_bytes, outfit, upload


def test_upload_manual_confirmation_and_draft_recovery(client):
    draft = upload(client)
    assert draft["is_mock"] and draft["provider"] == "mock"
    assert "没有分析图片" in draft["suggestions"]["notice"]
    assert client.get("/api/clothes").json()["data"] == []
    assert client.get("/api/clothes/drafts").json()["data"][0]["image_ref"] == draft["image_ref"]
    response = client.post("/api/clothes", json={"image_ref": draft["image_ref"], "name": "白色上衣", "category": "上衣", "color": "白色"})
    assert response.status_code == 201
    assert client.get("/api/clothes/drafts").json()["data"] == []
    assert client.get(response.json()["data"]["image_url"]).headers["content-type"] == "image/jpeg"
    assert client.post("/api/clothes", json={"image_ref": draft["image_ref"], "name": "重复", "category": "其他", "color": "白"}).status_code == 409


@pytest.mark.parametrize("mime,content", [("text/plain", b"hello"), ("image/png", b"not a png"), ("image/jpeg", image_bytes()), ("image/svg+xml", b"<svg/>")])
def test_invalid_file_rejected_without_draft(client, mime, content):
    response = client.post("/api/clothes/recognitions", files={"file": ("wrong", content, mime)})
    assert response.status_code == 415
    assert response.json()["error"]["code"] == "INVALID_IMAGE"
    assert client.get("/api/clothes/drafts").json()["data"] == []


def test_large_file_rejected(client, settings):
    response = client.post("/api/clothes/recognitions", files={"file": ("large.png", b"0" * (settings.max_upload_mb * 1024 * 1024 + 1), "image/png")})
    assert response.status_code == 413


def test_recognition_failure_can_retry_and_save_manually(client):
    adapter = client.app.state.providers["recognition"]
    adapter.fail = True
    draft = upload(client)
    assert draft["status"] == "failed" and draft["error"]
    adapter.fail = False
    retried = client.post("/api/clothes/recognitions", data={"image_ref": draft["image_ref"]}).json()["data"]
    assert retried["status"] == "succeeded"
    adapter.fail = True
    assert garment(client)["recognition_status"] == "failed"


def test_clothes_filter_edit_and_null_validation(client):
    c = garment(client)
    assert len(client.get("/api/clothes?category=上衣").json()["data"]) == 1
    assert client.get("/api/clothes?category=鞋").json()["data"] == []
    assert client.patch(f'/api/clothes/{c["id"]}', json={"name": "修改名称", "category": "外套"}).json()["data"]["name"] == "修改名称"
    assert client.patch(f'/api/clothes/{c["id"]}', json={"name": None}).status_code == 422
    assert client.patch(f'/api/clothes/{c["id"]}', json={"name": "  "}).status_code == 422
    assert client.get("/api/clothes?category=非法").status_code == 422


def test_outfit_idempotency_including_concurrent_requests(client):
    ids = [garment(client)["id"], garment(client, "牛仔裤", "裤子")["id"]]
    def submit(_):
        return client.post("/api/outfits", json={"clothing_ids": ids}, headers={"Idempotency-Key": "concurrent-key-01"})
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(submit, range(4)))
    assert all(r.status_code == 201 for r in responses)
    assert len({r.json()["data"]["id"] for r in responses}) == 1
    assert len(client.get("/api/outfits").json()["data"]) == 1
    assert len(client.get("/api/stories").json()["data"]) == 1
    assert client.post("/api/outfits", json={"clothing_ids": ids[:1]}, headers={"Idempotency-Key": "concurrent-key-01"}).status_code == 409


def test_invalid_selection_is_atomic(client):
    c = garment(client)
    for ids in ([], [c["id"], c["id"]], [c["id"], uid()]):
        r = client.post("/api/outfits", json={"clothing_ids": ids}, headers={"Idempotency-Key": "invalid-key-01"})
        assert r.status_code in (404, 422)
    assert client.get("/api/outfits").json()["data"] == []
    assert client.get("/api/stories").json()["data"] == []
    assert client.post("/api/outfits", json={"clothing_ids": [c["id"]]}).status_code == 422


def test_soft_deletion_preserves_snapshot_and_story(client):
    c = garment(client, "原始白衬衫")
    o = outfit(client, [c["id"]])
    client.patch(f'/api/clothes/{c["id"]}', json={"name": "后来改名"})
    client.delete(f'/api/clothes/{c["id"]}')
    assert client.get("/api/clothes").json()["data"] == []
    saved = client.get(f'/api/outfits/{o["id"]}').json()["data"]
    assert saved["items"][0]["name"] == "原始白衬衫"
    assert saved["items"][0]["deleted_at"] and saved["story"]
    assert client.get(saved["items"][0]["image_url"]).status_code == 200
    assert client.get(f'/api/clothes/{c["id"]}/outfits').json()["data"][0]["id"] == o["id"]
    assert client.post("/api/outfits", json={"clothing_ids": [c["id"]]}, headers={"Idempotency-Key": "new-after-delete"}).status_code == 404


def test_story_empty_edit_delete_and_recreate(client):
    o = outfit(client)
    sid = o["story"]["id"]
    assert o["story"]["title"] == "" and o["story"]["content"] == ""
    patch = {"title": "周末看展", "content": "这一天有好天气。", "date": "2026-12-02"}
    assert client.patch(f"/api/stories/{sid}", json=patch).status_code == 200
    assert client.get(f"/api/stories/{sid}").json()["data"]["content"] == patch["content"]
    assert client.post("/api/stories", json={"outfit_id": o["id"]}).status_code == 409
    assert client.delete(f"/api/stories/{sid}").status_code == 200
    assert client.get(f'/api/outfits/{o["id"]}').json()["data"]["story"] is None
    assert client.post("/api/stories", json={"outfit_id": o["id"]}).status_code == 201
    assert client.get(f'/api/outfits/{o["id"]}').status_code == 200


def test_story_memory_v2_partial_patch_and_defaults(client):
    o = outfit(client, key="memory-v2-patch")
    sid = o["story"]["id"]
    story = client.get(f"/api/stories/{sid}").json()["data"]
    assert story["favorite"] is False and story["status"] == "ready"
    assert story["mood"] is None and story["character"] is None and story["image_url"] is None
    # 部分更新：只传 favorite/mood/character，title/content/date 不动
    patched = client.patch(f"/api/stories/{sid}", json={"favorite": True, "mood": 3, "character": "niannian"}).json()["data"]
    assert patched["favorite"] is True and patched["mood"] == 3 and patched["character"] == "niannian"
    assert patched["title"] == "" and patched["content"] == "" and patched["date"] == story["date"]
    # 全量旧写法仍然兼容
    full = client.patch(f"/api/stories/{sid}", json={"title": "极光之夜", "content": "和看山一起看极光。", "date": "2026-12-08"}).json()["data"]
    assert full["title"] == "极光之夜" and full["favorite"] is True and full["mood"] == 3
    # 非法心情值拒绝
    assert client.patch(f"/api/stories/{sid}", json={"mood": 5}).status_code == 422
    # 空 body 无害
    assert client.patch(f"/api/stories/{sid}", json={}).status_code == 200
    # outfit_view 透传新字段
    assert client.get(f'/api/outfits/{o["id"]}').json()["data"]["story"]["favorite"] is True


def test_tryon_failure_retry_keeps_business_data(client):
    o = outfit(client)
    adapter = client.app.state.providers["tryon"]
    adapter.fail = True
    tid = client.post("/api/tryon/tasks", json={"outfit_id": o["id"]}).json()["data"]["id"]
    assert client.get(f"/api/tryon/tasks/{tid}").json()["data"]["status"] == "failed"
    assert client.get(f'/api/outfits/{o["id"]}').json()["data"]["story"]["id"] == o["story"]["id"]
    adapter.fail = False
    next_id = client.post("/api/tryon/tasks", json={"outfit_id": o["id"]}).json()["data"]["id"]
    result = client.get(f"/api/tryon/tasks/{next_id}").json()["data"]
    assert next_id != tid and result["status"] == "succeeded" and result["is_mock"]
    assert client.get(result["result_url"]).headers["content-type"] == "image/png"


def test_aidge_reads_json_success(settings, monkeypatch):
    result_url = "https://example.test/result.png"
    payload = {"Success": True, "Data": {"ImageUrl": result_url}}
    monkeypatch.setattr("app.adapters.ali_tryon.request.urlopen", lambda *_args, **_kwargs: BytesIO(json.dumps(payload).encode()))

    assert AliTryon(settings)._call({"Resolution": "1K"}) == result_url


def test_aidge_rejects_oversized_tryon_without_removing_outfit(client, settings, monkeypatch):
    ids = [garment(client)["id"] for _ in range(7)]
    saved = outfit(client, ids, key="aidge-item-limit")
    mock = client.app.state.providers["tryon"]
    adapter = AliTryon(settings)
    received = []

    def render(images, destination, *, gender, categories):
        received.append((len(images), gender, categories))
        return mock.render(images, destination, gender=gender, categories=categories)

    monkeypatch.setattr(adapter, "render", render)
    monkeypatch.setitem(client.app.state.providers, "tryon", adapter)

    response = client.post("/api/tryon/tasks", json={"outfit_id": saved["id"]})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "TRYON_TOO_MANY_ITEMS"
    reloaded = client.get(f"/api/outfits/{saved['id']}").json()["data"]
    assert [item["clothing_id"] for item in reloaded["items"]] == ids
    assert reloaded["tryon_task"] is None
    assert client.get("/api/health").json()["data"]["tryon_max_items"] == 6

    foreign_id = garment(client)["id"]
    invalid = client.post("/api/tryon/tasks", json={"outfit_id": saved["id"], "clothing_ids": [foreign_id]})
    assert invalid.status_code == 422
    assert invalid.json()["error"]["code"] == "INVALID_TRYON_SELECTION"

    selected = ids[1:7]
    valid = client.post("/api/tryon/tasks", json={
        "outfit_id": saved["id"], "gender": "male", "clothing_ids": selected,
    })
    assert valid.status_code == 202
    tid = valid.json()["data"]["id"]
    task = client.get(f"/api/tryon/tasks/{tid}").json()["data"]
    assert (task["status"], task["gender"], task["clothing_ids"]) == ("succeeded", "male", selected)
    assert received[0][:2] == (6, "male")
    final_outfit = client.get(f"/api/outfits/{saved['id']}").json()["data"]
    assert [item["clothing_id"] for item in final_outfit["items"]] == ids


def test_tryon_timeout_marks_failed_without_exception_details(client):
    o = outfit(client, key="tryon-timeout")
    adapter = client.app.state.providers["tryon"]

    def timeout(*args, **kwargs):
        raise TimeoutError("provider secret timeout details")

    adapter.render = timeout
    tid = client.post("/api/tryon/tasks", json={"outfit_id": o["id"]}).json()["data"]["id"]

    failed = client.get(f"/api/tryon/tasks/{tid}").json()["data"]

    assert failed["status"] == "failed"
    assert failed["error"] == "试衣生成超时，请重试"
    assert "provider secret" not in failed["error"]


def test_unregistered_provider_fails_settings_startup(tmp_path):
    with pytest.raises(ValueError, match=r"recognition_provider=.*mock"):
        Settings(data_dir=tmp_path / "data", recognition_provider="not-registered")


def test_assistant_context_selection_and_clear(client):
    ids = [garment(client)["id"], garment(client, "裤子", "裤子")["id"]]
    response = client.post("/api/stylist/recommend", json={"text": "周末散步", "selected_ids": ids[:1]}).json()["data"]
    assert response["is_mock"] and response["sources"] == [] and ids[0] in response["clothing_ids"]
    sid = response["session_id"]
    chat = client.post("/api/stylist/chat", json={"text": "想更轻松一些", "selected_ids": ids, "session_id": sid}).json()["data"]
    assert "周末散步" in chat["content"]
    assert len(client.get(f"/api/stylist/sessions/{sid}").json()["data"]["messages"]) == 4
    assert client.delete(f"/api/stylist/sessions/{sid}/messages").status_code == 200
    assert client.get(f"/api/stylist/sessions/{sid}").json()["data"]["messages"] == []
    assert len(client.get("/api/clothes").json()["data"]) == 2
    client.delete(f"/api/clothes/{ids[0]}")
    assert client.post("/api/stylist/chat", json={"text": "看看这套", "selected_ids": ids}).status_code == 422


def test_invalid_provider_recommendation_and_timeout(client):
    garment(client)
    provider = client.app.state.providers["stylist"]
    provider.respond = lambda *args: {"clothing_ids": [uid()], "content": "错误建议"}
    assert client.post("/api/stylist/recommend", json={"text": "散步"}).status_code == 502
    def timeout(*args):
        raise TimeoutError("内部错误不应返回给用户")
    provider.respond = timeout
    response = client.post("/api/stylist/chat", json={"text": "散步"})
    assert response.status_code == 504
    assert "内部错误" not in response.text


def test_glm_authentication_failure_is_visible_in_all_three_flows(client, monkeypatch):
    saved = outfit(client)
    sid = saved["story"]["id"]
    providers = client.app.state.providers
    providers["recognition"] = GlmRecognition("test-key")
    providers["stylist"] = GlmStylist("test-key")
    providers["story"] = GlmStory("test-key")

    def reject(req, **_kwargs):
        raise HTTPError(req.full_url, 401, "upstream private details", {}, None)

    monkeypatch.setattr("app.adapters.chat_completion.request.urlopen", reject)
    message = "智谱 API Key 验证失败，请检查服务配置"

    draft = upload(client)
    assert draft["status"] == "failed"
    assert draft["error"].startswith(message)

    response = client.post("/api/stylist/recommend", json={"text": "通勤"})
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "PROVIDER_AUTH_FAILED"
    assert response.json()["message"] == message

    generation_id = client.post(f"/api/stories/{sid}/generations").json()["data"]["id"]
    story = client.get(f"/api/story-generations/{generation_id}").json()["data"]
    assert story["status"] == "failed"
    assert story["error"] == message


def test_owner_boundary_and_controlled_media(client, settings):
    foreign = uid()
    with connect(settings) as db:
        db.execute("INSERT INTO users VALUES ('other-user','test')")
        db.execute("INSERT INTO media VALUES (?,?,?,?,?,?,?)", (foreign, "other-user", "private.jpg", "image/jpeg", now(), None, 0))
    assert client.get(f"/api/media/{foreign}").status_code == 404
    assert client.post("/api/clothes", json={"image_ref": foreign, "name": "他人的图片", "color": "白", "category": "其他"}).status_code == 404
    assert client.get("/api/media/..%2F..%2Fetc%2Fpasswd").status_code == 404
    assert client.get("/api/not-a-route").status_code == 404


def test_restart_persistence_and_interrupted_task_recovery(client, settings):
    c = garment(client)
    o = outfit(client, [c["id"]])
    client.patch(f'/api/stories/{o["story"]["id"]}', json={"title": "重启记忆", "content": "依然存在", "date": "2026-12-02"})
    tid = uid()
    with connect(settings) as db:
        db.execute(
            "INSERT INTO tryon_tasks (id, owner_id, outfit_id, status, provider, is_mock, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)",
            (tid, "local-demo", o["id"], "processing", "mock", 1, now(), now()),
        )
    with TestClient(create_app(settings)) as restarted:
        assert restarted.get("/api/clothes").json()["data"][0]["id"] == c["id"]
        assert restarted.get(c["image_url"]).status_code == 200
        assert restarted.get(f'/api/outfits/{o["id"]}').json()["data"]["story"]["content"] == "依然存在"
        assert restarted.get(f"/api/tryon/tasks/{tid}").json()["data"]["status"] == "failed"
        with connect(settings) as db:
            assert db.execute("PRAGMA foreign_keys").fetchone()[0] == 1
            assert db.execute("PRAGMA foreign_key_check").fetchall() == []


def test_openapi_and_local_mode(client):
    assert client.get("/docs").status_code == 200
    paths = client.get("/openapi.json").json()["paths"]
    assert "/api/outfits" in paths and "/api/clothes/recognitions" in paths
    assert client.get("/api/health").json()["data"]["mode"] == "local-single-user"
