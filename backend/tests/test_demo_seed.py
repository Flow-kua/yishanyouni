from collections import Counter

from fastapi.testclient import TestClient

from app.db import connect
from app.demo_seed import ASSETS
from app.main import create_app

from conftest import garment


def test_demo_wardrobe_is_imported_once_without_duplicating_existing_photos(settings):
    with TestClient(create_app(settings)) as client:
        original = garment(client, name="我自己的白色上衣")
        with connect(settings) as db:
            media = db.execute("SELECT filename FROM media WHERE id=?", (original["image_ref"],)).fetchone()
        (settings.media_dir / media["filename"]).write_bytes((ASSETS / "top-01.jpg").read_bytes())

    settings.seed_demo_wardrobe = True
    with TestClient(create_app(settings)) as client:
        items = client.get("/api/clothes").json()["data"]
        assert Counter(item["category"] for item in items) == {"上衣": 10, "裤子": 10}
        assert client.get(f'/api/clothes/{original["id"]}').json()["data"]["name"] == "我自己的白色上衣"
        imported = next(item for item in items if item["id"] != original["id"])
        assert client.get(imported["image_url"]).status_code == 200
        assert client.delete(f'/api/clothes/{imported["id"]}').status_code == 200

    with TestClient(create_app(settings)) as client:
        assert len(client.get("/api/clothes").json()["data"]) == 19
