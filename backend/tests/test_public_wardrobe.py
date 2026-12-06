from fastapi.testclient import TestClient
from PIL import Image

from app.main import create_app

from conftest import garment, image_bytes


def test_public_wardrobe_only_exposes_explicit_publications(settings):
    settings.enable_server_demo = False
    token = "a" * 64
    url = "/api/public/wardrobe"
    with TestClient(create_app(settings)) as client:
        assert client.get("/api/clothes").status_code == 404
        assert client.get("/api/outfits").status_code == 404
        assert client.get("/api/media/" + "b" * 32).status_code == 404
        assert client.get(url).json()["data"] == []
        publication = {
            "kind": "outfit", "title": "公开预览专用测试", "publication_token": token,
        }
        files = {"file": ("preview.png", image_bytes(), "image/png")}
        created = client.post(url, data=publication, files=files)
        assert created.status_code == 201, created.text
        public = created.json()["data"]
        assert client.post(url, data=publication, files=files).json()["data"]["id"] == public["id"]
        assert client.get(url).json()["data"] == [public]
        assert client.get(public["image_url"]).headers["content-type"] == "image/jpeg"
        assert "publication_token" not in public and "owner_hash" not in public
        assert client.delete(f"{url}/{public['id']}").status_code == 404
        assert client.delete(f"{url}/{public['id']}", headers={"X-Publication-Token": token}).status_code == 200
        assert client.get(public["image_url"]).status_code == 404
        assert client.get(url).json()["data"] == []


def test_public_tryon_requires_public_garments_and_exposes_only_the_result(settings):
    class TestAdapter:
        is_mock = False
        max_items = 6
        selections = []
        fail = False

        def render(self, paths, output, *, gender, categories):
            self.selections.append((len(paths), gender, categories))
            if self.fail:
                raise TimeoutError()
            Image.new("RGB", (40, 60), "blue").save(output, "PNG")

    settings.seed_demo_wardrobe = True
    settings.oss_endpoint = "public-example.test"
    settings.oss_bucket = "test"
    settings.ali_ak_id = "test-id"
    settings.ali_ak_secret = "test-secret"
    adapter = TestAdapter()
    app = create_app(settings)
    app.state.providers["tryon"] = adapter
    token = "a" * 64
    headers = {"X-Publication-Token": token}
    url = "/api/public/wardrobe"
    with TestClient(app) as client:
        private = garment(client, name="本人衣物")
        samples = client.get(f"{url}/samples").json()["data"]
        clothing_ids = [
            next(item["id"] for item in samples if item["category"] == category)
            for category in ("裤子", "上衣")
        ]
        publication = client.post(url, data={"kind": "outfit", "title": "公开穿搭", "publication_token": token},
                                  files={"file": ("preview.png", image_bytes(), "image/png")}).json()["data"]
        task = f"{url}/{publication['id']}/tryon"
        assert client.post(task, json={"clothing_ids": clothing_ids}).status_code == 404
        rejected = client.post(task, headers=headers, json={"clothing_ids": [private["id"]]})
        assert rejected.status_code == 422
        assert rejected.json()["error"]["code"] == "CLOTHING_NOT_PUBLIC"
        assert adapter.selections == []

        accepted = client.post(task, headers=headers, json={"clothing_ids": clothing_ids, "gender": "male"})
        assert accepted.status_code == 202
        assert adapter.selections == [(2, "male", ["裤子", "上衣"])]
        result = client.get(task, headers=headers).json()["data"]
        assert result["status"] == "succeeded"
        result_url = result["result_url"]
        assert client.get(result_url).headers["content-type"] == "image/jpeg"
        card, = client.get(url).json()["data"]
        assert (card["is_tryon"], card["image_url"]) == (True, result_url)

        adapter.fail = True
        assert client.post(task, headers=headers, json={"clothing_ids": clothing_ids}).status_code == 202
        assert client.get(task, headers=headers).json()["data"]["status"] == "failed"
        assert client.get(url).json()["data"][0]["image_url"] == result_url
        assert client.delete(f"{url}/{publication['id']}", headers=headers).status_code == 200
        assert client.get(result_url).status_code == 404
