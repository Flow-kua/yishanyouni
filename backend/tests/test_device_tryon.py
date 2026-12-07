from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import create_app
from conftest import image_bytes


@pytest.mark.parametrize("succeeds", (True, False))
def test_device_tryon_stays_private_until_publication(settings, monkeypatch, succeeds):
    settings.enable_server_demo = False
    settings.tryon_provider = "aidge"
    settings.tryon_api_key = "test-aidge-key"
    settings.oss_endpoint = "oss-example.test"
    settings.oss_bucket = "test"
    settings.ali_ak_id = "test-id"
    settings.ali_ak_secret = "test-secret"
    app = create_app(settings)
    adapter = app.state.providers["tryon"]
    objects, signed, removed = {}, [], []

    class OSS:
        def put_object(self, key, data):
            objects[key] = data
            return type("UploadResult", (), {"versionid": "test-version"})()

        def put_object_from_file(self, key, path):
            with open(path, "rb") as photo:
                return self.put_object(key, photo.read())

        def sign_url(self, method, key, expires, *, slash_safe):
            signed.append(key)
            return f"https://oss-example.test/{key}"

        def delete_object(self, key, params):
            assert params == {"versionId": "test-version"}
            removed.append(key)
            del objects[key]

    def render(payload):
        assert payload["ModelImageUrl"] == adapter.model_template_male
        assert payload["ClothType"] == "tops,bottoms"
        assert len(objects) == 2 and set(objects) == set(signed)
        assert all(data.startswith(b"\xff\xd8") for data in objects.values())
        if not succeeds:
            raise TimeoutError("hidden provider details")
        return "result"

    monkeypatch.setattr(adapter.uploader, "client_factory", lambda _: OSS())
    monkeypatch.setattr(adapter, "_call", render)
    monkeypatch.setattr(adapter, "_download", lambda _, output: output.write_bytes(image_bytes("blue")))
    with TestClient(app) as client:
        public = "/api/public/wardrobe"
        device = "/api/device-tryon"
        assert client.get(f"{device}/capabilities").json()["data"]["enabled"]
        request = dict(data={"gender": "male", "categories": ["上衣", "下装"]}, files=[
            ("files", ("top.png", image_bytes(), "image/png")),
            ("files", ("pants.png", image_bytes("black"), "image/png")),
        ])
        assert client.post(f"{device}/jobs", **request).status_code == 422
        assert not objects and not removed
        started = client.post(f"{device}/jobs", headers={"X-Device-Tryon": "1"}, **request)
        assert started.status_code == 202, started.text
        ticket = started.json()["data"]
        url = f'{device}/jobs/{ticket["id"]}'
        headers = {"X-Tryon-Token": ticket["token"]}
        assert not objects and len(removed) == 3  # 包括用于验证权限的空对象。
        assert client.get(public).json()["data"] == []
        assert not (settings.data_dir / "public_wardrobe").exists()
        assert client.get(url).status_code == 404
        assert client.get(f"{url}/image", headers={"X-Tryon-Token": "wrong"}).status_code == 404
        status = client.get(url, headers=headers).json()["data"]
        if not succeeds:
            assert status == {"status": "failed", "error": "试衣服务超时，请重试。"}
            assert client.get(f"{url}/image", headers=headers).status_code == 409
            return
        assert status["status"] == "succeeded"
        result = client.get(f"{url}/image", headers=headers)
        assert result.headers["cache-control"] == "no-store"
        assert Image.open(BytesIO(result.content)).format == "JPEG"
        assert client.delete(url, headers=headers).status_code == 204
        assert client.get(f"{url}/image", headers=headers).status_code == 404
        published = client.post(public, data={
            "kind": "outfit", "title": "试衣测试", "publication_token": "b" * 64, "is_tryon": "true",
        }, files={"file": ("result.jpg", result.content, "image/jpeg")})
        assert published.status_code == 201
        item, = client.get(public).json()["data"]
        assert item["is_tryon"]
