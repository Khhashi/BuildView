from urllib.parse import parse_qs, urlsplit

import pytest

from buildview_api.settings import MissingSettingError, load_settings
from buildview_api.storage import MemoryStorage, ModelStorage, R2Storage

# A made-up key: signing works offline, so no real R2 account is needed.
FAKE_SECRET = "not-a-real-secret"  # noqa: S105
R2 = R2Storage(
    account_id="abc123", access_key_id="KEYID", secret_access_key=FAKE_SECRET, bucket="buildview"
)


def test_memory_storage_keeps_replaces_and_deletes_files():
    storage: ModelStorage = MemoryStorage()
    storage.put("projects/p/a.ifc", b"one", "application/x-step")
    storage.put("projects/p/a.ifc", b"two", "application/x-step")

    assert storage.get("projects/p/a.ifc") == b"two"
    storage.delete("projects/p/a.ifc")
    storage.delete("projects/p/a.ifc")  # Deleting twice is fine.
    with pytest.raises(KeyError):
        storage.get("projects/p/a.ifc")


def test_r2_download_links_are_signed_and_expire():
    url = urlsplit(R2.download_url("projects/p/model.glb", expires_s=300))
    query = parse_qs(url.query)

    assert url.scheme == "https"
    assert url.hostname == "abc123.r2.cloudflarestorage.com"
    assert url.path == "/buildview/projects/p/model.glb"
    assert query["X-Amz-Expires"] == ["300"]
    assert query["X-Amz-Algorithm"] == ["AWS4-HMAC-SHA256"]
    assert "X-Amz-Signature" in query
    assert FAKE_SECRET not in url.geturl()


def test_r2_upload_links_sign_the_content_type():
    url = urlsplit(R2.upload_url("projects/p/v2.ifc", "application/x-step", expires_s=600))
    query = parse_qs(url.query)

    assert query["X-Amz-Expires"] == ["600"]
    assert "content-type" in query["X-Amz-SignedHeaders"][0]


def test_r2_needs_all_four_settings():
    with pytest.raises(MissingSettingError, match="R2_SECRET_ACCESS_KEY"):
        R2Storage.from_settings(
            load_settings({"R2_ACCOUNT_ID": "a", "R2_ACCESS_KEY_ID": "b", "R2_BUCKET": "c"})
        )
