import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.main import create_app


@pytest.fixture
def settings(tmp_path):
    return Settings(data_dir=tmp_path / "data", seed_demo_wardrobe=False, enable_server_demo=True)


@pytest.fixture
def client(settings):
    with TestClient(create_app(settings)) as client:
        yield client


def image_bytes(color="white"):
    buffer = io.BytesIO()
    Image.new("RGB", (80, 120), color).save(buffer, "PNG")
    return buffer.getvalue()


def upload(client, color="white"):
    response = client.post("/api/clothes/recognitions", files={"file": ("photo.png", image_bytes(color), "image/png")})
    assert response.status_code == 200, response.text
    return response.json()["data"]


def garment(client, name="白衬衫", category="上衣", color="白色"):
    draft = upload(client)
    response = client.post("/api/clothes", json={"image_ref": draft["image_ref"], "name": name, "category": category, "color": color})
    assert response.status_code == 201, response.text
    return response.json()["data"]


def outfit(client, ids=None, key="test-idempotency-0001"):
    ids = ids or [garment(client)["id"]]
    response = client.post("/api/outfits", json={"clothing_ids": ids}, headers={"Idempotency-Key": key})
    assert response.status_code == 201, response.text
    return response.json()["data"]
