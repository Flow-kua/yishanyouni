import hashlib

import pytest

from app.config import Settings
from app.oss import OSSUploader, TRYON_IMAGE_LINK_SECONDS


class FakeOSSClient:
    def __init__(self):
        self.calls = []
        self.signatures = []

    def put_object_from_file(self, key, local_path):
        self.calls.append((key, local_path))

    def sign_url(self, method, key, expires, *, slash_safe):
        self.signatures.append((method, key, expires, slash_safe))
        return f"https://yishan-test.oss-cn-shenzhen.aliyuncs.com/{key}?signature=test"


def make_uploader(settings, client):
    return OSSUploader(settings, client_factory=lambda _: client)


def oss_settings(tmp_path, **overrides):
    values = {
        "data_dir": tmp_path / "data",
        "oss_endpoint": "oss-cn-shenzhen.aliyuncs.com",
        "oss_bucket": "yishan-test",
        "ali_ak_id": "test-ak-id",
        "ali_ak_secret": "test-ak-secret",
    }
    values.update(overrides)
    return Settings(**values)


def test_upload_derives_sha256_key_and_preserves_extension(tmp_path):
    local_path = tmp_path / "商品图.PNG"
    local_path.write_bytes(b"image-content")
    client = FakeOSSClient()

    url = make_uploader(oss_settings(tmp_path), client).upload(local_path)

    expected_key = f"{hashlib.sha256(b'image-content').hexdigest()[:16]}.PNG"
    assert client.calls == [(expected_key, str(local_path))]
    assert url.endswith(f"/{expected_key}?signature=test")


def test_upload_accepts_custom_key(tmp_path):
    local_path = tmp_path / "photo.jpg"
    local_path.write_bytes(b"image-content")
    client = FakeOSSClient()

    make_uploader(oss_settings(tmp_path), client).upload(local_path, key="clothes/custom.jpg")

    assert client.calls == [("clothes/custom.jpg", str(local_path))]


def test_upload_returns_temporary_signed_read_url(tmp_path):
    local_path = tmp_path / "photo.jpg"
    local_path.write_bytes(b"image-content")
    client = FakeOSSClient()

    url = make_uploader(oss_settings(tmp_path), client).upload(local_path, key="photo.jpg")

    assert url == "https://yishan-test.oss-cn-shenzhen.aliyuncs.com/photo.jpg?signature=test"
    assert client.signatures == [("GET", "photo.jpg", TRYON_IMAGE_LINK_SECONDS, True)]


@pytest.mark.parametrize("missing", ["oss_endpoint", "oss_bucket", "ali_ak_id", "ali_ak_secret"])
def test_upload_rejects_missing_oss_configuration(tmp_path, missing):
    local_path = tmp_path / "photo.jpg"
    local_path.write_bytes(b"image-content")
    client = FakeOSSClient()

    with pytest.raises(ValueError, match="OSS 配置不完整"):
        make_uploader(oss_settings(tmp_path, **{missing: ""}), client).upload(local_path)


def test_upload_propagates_client_error(tmp_path):
    local_path = tmp_path / "photo.jpg"
    local_path.write_bytes(b"image-content")

    class FailingClient(FakeOSSClient):
        def put_object_from_file(self, key, local_path):
            raise RuntimeError("oss upload failed")

    with pytest.raises(RuntimeError, match="oss upload failed"):
        make_uploader(oss_settings(tmp_path), FailingClient()).upload(local_path, key="photo.jpg")
