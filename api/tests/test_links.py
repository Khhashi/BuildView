import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from buildview_api import demo_router
from buildview_api.access import Role
from buildview_api.links import (
    NotAllowedError,
    demo_link,
    download_link,
    project_key,
    upload_link,
)
from buildview_api.main import app
from buildview_api.storage import MemoryStorage
from tests.conftest import needs_database
from tests.test_access import add_project

PROJECT = uuid.UUID("00000000-0000-0000-0000-000000000001")


def test_keys_stay_inside_the_project_folder():
    assert project_key(PROJECT, "model v2.ifc") == f"projects/{PROJECT}/model v2.ifc"
    for bad in ["../other/model.ifc", "a/b.ifc", "..ifc", "", ".hidden", "x" * 201]:
        with pytest.raises(ValueError, match="Not a valid file name"):
            project_key(PROJECT, bad)


def test_demo_links_only_for_the_listed_files():
    storage = MemoryStorage()

    assert demo_link(storage, "model.glb") == "memory://demo/duplex/model.glb?expires=300"
    with pytest.raises(NotAllowedError):
        demo_link(storage, "secret-project.ifc")


def test_demo_endpoint(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(demo_router, "storage", MemoryStorage)
    client = TestClient(app)

    ok = client.get("/demo/files/clashes.json")
    assert ok.status_code == 200
    assert ok.json() == {
        "url": "memory://demo/duplex/clashes.json?expires=300",
        "expires_in_s": 300,
    }
    assert client.get("/demo/files/other.ifc").status_code == 404


def test_demo_endpoint_without_storage_settings(monkeypatch: pytest.MonkeyPatch):
    demo_router.storage.cache_clear()
    for name in ("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"):
        monkeypatch.delenv(name, raising=False)

    response = TestClient(app).get("/demo/files/model.glb")

    assert response.status_code == 503
    demo_router.storage.cache_clear()


@needs_database
def test_project_links_follow_the_access_rules(migrated):
    storage = MemoryStorage()
    with Session(migrated) as session:
        house = add_project(
            session, "house", {"viewer@example.com": Role.VIEWER, "editor@example.com": Role.EDITOR}
        )

        link = download_link(session, storage, house.id, "viewer@example.com", "a.ifc")
        assert link == f"memory://projects/{house.id}/a.ifc?expires=300"

        with pytest.raises(NotAllowedError):
            upload_link(session, storage, house.id, "viewer@example.com", "a.ifc")
        url, content_type = upload_link(session, storage, house.id, "editor@example.com", "A.IFC")
        assert content_type == "application/x-step"
        assert url.startswith(f"memory://projects/{house.id}/A.IFC?upload")

        with pytest.raises(ValueError, match="Only .glb, .ifc, .json"):
            upload_link(session, storage, house.id, "editor@example.com", "run.exe")
        with pytest.raises(NotAllowedError):
            download_link(session, storage, house.id, "stranger@example.com", "a.ifc")
        with pytest.raises(NotAllowedError):
            download_link(session, storage, uuid.uuid4(), "viewer@example.com", "a.ifc")
