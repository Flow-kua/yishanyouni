import json

import pytest

from app.adapters.glm_stylist import GlmStylist
from conftest import garment, outfit, upload


EXTENDED_FIELDS = ("material", "pattern", "style", "season", "occasion", "fit", "color_group")


def test_glm_recommendation_accepts_partial_wardrobe_attributes(client, monkeypatch):
    clothing_id = garment(client)["id"]
    assert client.patch(f"/api/clothes/{clothing_id}", json={"style": ["休闲"]}).status_code == 200
    provider = GlmStylist("offline-test")
    prompts = []

    def generate(_system, prompt):
        prompts.append(prompt)
        return json.dumps({"content": "适合散步", "clothing_ids": [clothing_id], "reason": "休闲", "style": "休闲"})

    monkeypatch.setattr(provider, "_glm_call", generate)
    monkeypatch.setitem(client.app.state.providers, "stylist", provider)
    result = client.post("/api/stylist/recommend", json={"text": "周末散步", "selected_ids": [clothing_id]})

    assert result.status_code == 200, result.text
    assert result.json()["data"]["clothing_ids"] == [clothing_id]
    assert "·休闲）" in prompts[0]


def test_extended_attributes_round_trip_and_basic_defaults(client):
    draft = upload(client)
    payload = {
        "image_ref": draft["image_ref"],
        "name": "蓝色牛仔外套",
        "category": "外套",
        "color": "浅蓝色",
        "material": "牛仔",
        "pattern": "纯色",
        "style": ["休闲", "街头"],
        "season": ["春", "秋"],
        "occasion": ["日常", "户外"],
        "fit": "宽松",
        "color_group": "蓝",
    }
    created = client.post("/api/clothes", json=payload)
    assert created.status_code == 201, created.text
    assert {field: created.json()["data"][field] for field in EXTENDED_FIELDS} == {
        "material": "牛仔",
        "pattern": "纯色",
        "style": ["休闲", "街头"],
        "season": ["春", "秋"],
        "occasion": ["日常", "户外"],
        "fit": "宽松",
        "color_group": "蓝",
    }

    listing = client.get("/api/clothes").json()["data"]
    saved = next(item for item in listing if item["id"] == created.json()["data"]["id"])
    assert saved["style"] == ["休闲", "街头"]
    assert saved["season"] == ["春", "秋"]
    assert saved["occasion"] == ["日常", "户外"]

    basic = garment(client, name="基础衣物")
    assert {field: basic[field] for field in EXTENDED_FIELDS} == {field: None for field in EXTENDED_FIELDS}


def test_extended_attributes_patch_and_explicit_null_clearing(client):
    clothing = garment(client)
    patched = client.patch(
        f"/api/clothes/{clothing['id']}",
        json={"material": "亚麻", "style": ["学院"], "color_group": "白"},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["data"]["material"] == "亚麻"
    assert patched.json()["data"]["style"] == ["学院"]
    assert patched.json()["data"]["color_group"] == "白"

    cleared = client.patch(
        f"/api/clothes/{clothing['id']}",
        json={"material": None, "style": None, "color_group": None},
    )
    assert cleared.status_code == 200, cleared.text
    assert cleared.json()["data"]["material"] is None
    assert cleared.json()["data"]["style"] is None
    assert cleared.json()["data"]["color_group"] is None


@pytest.mark.parametrize(
    "field,value",
    [
        ("material", "木头"),
        ("pattern", "渐变"),
        ("fit", "紧身"),
        ("style", ["不存在的风格"]),
        ("season", ["梅雨"]),
        ("occasion", ["不存在的场合"]),
        ("color_group", "青"),
    ],
)
def test_invalid_extended_attribute_values_rejected(client, field, value):
    draft = upload(client)
    response = client.post(
        "/api/clothes",
        json={
            "image_ref": draft["image_ref"],
            "name": "非法属性测试",
            "category": "上衣",
            "color": "白",
            field: value,
        },
    )
    assert response.status_code == 422


def test_outfit_snapshot_does_not_expose_later_extended_attribute_edits(client):
    clothing = garment(client)
    saved_outfit = outfit(client, [clothing["id"]])
    updated = client.patch(
        f"/api/clothes/{clothing['id']}",
        json={
            "material": "皮革",
            "pattern": "刺绣",
            "style": ["正式"],
            "season": ["冬"],
            "occasion": ["正式"],
            "fit": "修身",
            "color_group": "黑",
        },
    )
    assert updated.status_code == 200

    snapshot = client.get(f"/api/outfits/{saved_outfit['id']}").json()["data"]["items"][0]
    assert all(snapshot.get(field) is None for field in EXTENDED_FIELDS)


def test_avatar_config_put_get_replace_with_empty_library(client):
    assert client.get("/api/avatar/config").json()["data"] == {"config": {}}

    first_config = {"avatar_id": "liukanshan", "clothing_ids": [], "asset_ref": "asset-1"}
    first = client.put("/api/avatar/config", json={"config": first_config})
    assert first.status_code == 200, first.text
    first_data = first.json()["data"]
    assert first_data["config"] == first_config
    assert client.get("/api/avatar/config").json()["data"]["config"] == first_config

    replacement = {"avatar_id": "liukanshan-v2", "clothing_ids": [], "asset_ref": "asset-2"}
    replaced = client.put("/api/avatar/config", json={"config": replacement})
    assert replaced.status_code == 200, replaced.text
    assert replaced.json()["data"]["id"] == first_data["id"]
    assert client.get("/api/avatar/config").json()["data"]["config"] == replacement
