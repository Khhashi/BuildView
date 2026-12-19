"""Uploading and listing model versions, with a real database and local storage."""

import time
from pathlib import Path

import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from buildview_api.auth import User, current_user
from buildview_api.db import get_session
from buildview_api.main import app
from buildview_api.storage import LocalStorage
from buildview_api.versions_router import get_storage
from tests.conftest import make_model, needs_database


@pytest.fixture
def storage(tmp_path: Path) -> LocalStorage:
    return LocalStorage(tmp_path / "files", "http://testserver", key=b"k" * 32)


@pytest.fixture
def as_user(migrated, storage):
    make_session = sessionmaker(migrated, expire_on_commit=False)

    def session():
        with make_session() as s:
            yield s

    def fake_user(request: Request) -> User:
        email = request.headers["X-Test-User"]
        return User(id=email, email=email, name=email)

    app.dependency_overrides[get_session] = session
    app.dependency_overrides[current_user] = fake_user
    app.dependency_overrides[get_storage] = lambda: storage

    def client_for(email: str) -> TestClient:
        client = TestClient(app)
        client.headers["X-Test-User"] = email
        return client

    yield client_for
    app.dependency_overrides.clear()


@pytest.fixture
def ifc_bytes(tmp_path: Path) -> bytes:
    path = tmp_path / "house.ifc"
    make_model().write(str(path))
    return path.read_bytes()


def upload(client, data: bytes, system="HVAC", name="hvac.ifc"):
    return client.post(
        "/projects/house/models",
        data={"system": system},
        files={"file": (name, data, "application/octet-stream")},
    )


@pytest.fixture
def team(as_user):
    owner = as_user("owner@example.com")
    assert owner.post("/projects", json={"name": "House", "slug": "house"}).status_code == 201
    owner.put("/projects/house/members", json={"email": "viewer@example.com", "role": "viewer"})
    return owner, as_user("viewer@example.com"), as_user("stranger@example.com")


@needs_database
def test_versions_count_up_per_system(team, ifc_bytes):
    owner, viewer, _ = team

    first = upload(owner, ifc_bytes)
    assert first.status_code == 201, first.text
    assert first.json()["version"] == 1
    assert first.json()["schema_name"] == "IFC4"
    assert first.json()["element_total"] > 0
    assert first.json()["size_bytes"] == len(ifc_bytes)

    assert upload(owner, ifc_bytes, system="  HVAC ").json()["version"] == 2
    assert upload(owner, ifc_bytes, system="Structure", name="s.ifc").json()["version"] == 1

    listed = viewer.get("/projects/house/models").json()
    assert [(v["system"], v["version"]) for v in listed] == [
        ("HVAC", 2),
        ("HVAC", 1),
        ("Structure", 1),
    ]
    assert listed[0]["uploaded_by"] == "owner@example.com"


@needs_database
def test_links_download_the_same_file(team, ifc_bytes):
    owner, viewer, _ = team
    upload(owner, ifc_bytes)

    link = viewer.get("/projects/house/models/HVAC/1/link").json()
    assert link["expires_in_s"] == 300
    path = link["url"].removeprefix("http://testserver")
    downloaded = viewer.get(path)
    assert downloaded.status_code == 200
    assert downloaded.content == ifc_bytes

    assert viewer.get("/projects/house/models/HVAC/9/link").status_code == 404
    # A changed signature or an old link does not work.
    tampered = path[:-1] + ("1" if path.endswith("0") else "0")
    assert viewer.get(tampered).status_code == 404


@needs_database
def test_expired_links_and_paths_outside_the_folder_are_refused(team, storage):
    owner, _, _ = team
    old = int(time.time()) - 10
    signature = storage.signature("x.ifc", old)
    assert owner.get(f"/local-files/x.ifc?expires={old}&signature={signature}").status_code == 404
    future = int(time.time()) + 100
    sneaky = "../../etc/passwd"
    sig = storage.signature(sneaky, future)
    response = owner.get(f"/local-files/{sneaky}?expires={future}&signature={sig}")
    assert response.status_code == 404


@needs_database
def test_viewers_and_strangers_cannot_upload(team, ifc_bytes):
    _, viewer, stranger = team

    assert upload(viewer, ifc_bytes).status_code == 404
    assert upload(stranger, ifc_bytes).status_code == 404
    assert stranger.get("/projects/house/models").status_code == 404
    assert stranger.get("/projects/house/models/HVAC/1/link").status_code == 404


@needs_database
def test_only_real_ifc_files_are_stored(team, ifc_bytes, storage):
    owner, _, _ = team

    assert upload(owner, b"not ifc", name="fake.ifc").status_code == 422
    assert upload(owner, ifc_bytes, name="model.zip").status_code == 415
    assert upload(owner, b"", name="empty.ifc").status_code == 422
    assert upload(owner, ifc_bytes, system="   ").status_code == 422
    assert not storage.folder.exists() or not any(storage.folder.rglob("*.ifc"))
    assert owner.get("/projects/house/models").json() == []


CASES = Path(__file__).parent / "cases"


@needs_database
def test_clashes_and_changes_use_the_stored_versions(team):
    owner, viewer, stranger = team
    structure = (CASES / "structure.ifc").read_bytes()

    assert viewer.get("/projects/house/clashes").json()["clashes"] == []

    upload(owner, structure, system="Structure", name="structure.ifc")
    assert viewer.get("/projects/house/clashes").json()["clashes"] == []

    upload(owner, (CASES / "hvac-crossing.ifc").read_bytes(), name="hvac.ifc")
    report = viewer.get("/projects/house/clashes").json()
    pairs = [{c["a"]["guid"], c["b"]["guid"]} for c in report["clashes"]]
    assert pairs == [{"0WALL000000000000000AA", "0DUCT00000000000000000"}]
    assert {s["name"] for s in report["systems"]} == {"HVAC", "Structure"}

    assert viewer.get("/projects/house/models/HVAC/changes").status_code == 404

    # Version 2 moves the duct away: the clash is gone and the change is listed.
    upload(owner, (CASES / "hvac-apart.ifc").read_bytes(), name="hvac.ifc")
    assert viewer.get("/projects/house/clashes").json()["clashes"] == []
    changes = viewer.get("/projects/house/models/HVAC/changes").json()
    assert (changes["system"], changes["from_version"], changes["to_version"]) == ("HVAC", 1, 2)
    assert changes["added"] or changes["changed"] or changes["removed"]

    assert stranger.get("/projects/house/clashes").status_code == 404
    assert stranger.get("/projects/house/models/HVAC/changes").status_code == 404
    assert viewer.get("/projects/house/clashes?tolerance_mm=9999").status_code == 422


@needs_database
def test_models_can_be_kept_in_the_database(migrated, team, ifc_bytes):
    """Without R2 or a folder, files go into PostgreSQL and links still work."""
    from buildview_api.storage import DatabaseStorage

    database = DatabaseStorage(migrated, "http://testserver", key=b"d" * 32)
    app.dependency_overrides[get_storage] = lambda: database
    owner, viewer, _ = team

    assert upload(owner, ifc_bytes).status_code == 201
    link = viewer.get("/projects/house/models/HVAC/1/link").json()["url"]
    path = link.removeprefix("http://testserver")
    assert viewer.get(path).content == ifc_bytes
    assert viewer.get(path[:-1] + ("1" if path.endswith("0") else "0")).status_code == 404

    database.put("x", b"one", "text/plain")
    database.put("x", b"two", "text/plain")
    assert database.get("x") == b"two"
    database.delete("x")
    with pytest.raises(KeyError):
        database.get("x")

    with migrated.connect() as connection:
        from sqlalchemy import text

        assert connection.scalar(text("SELECT count(*) FROM model_files")) == 1


def test_owners_delete_a_project_with_its_files(team, ifc_bytes, storage):
    owner, viewer, _ = team
    upload(owner, ifc_bytes)
    owner.post("/projects/house/findings", json={"title": "Pipe in wall"})
    owner.put("/projects/house/members", json={"email": "editor@example.com", "role": "editor"})
    editor = TestClient(app, headers={"X-Test-User": "editor@example.com"})
    assert any(storage.folder.rglob("*.ifc"))

    assert viewer.delete("/projects/house?confirm=house").status_code == 404
    assert editor.delete("/projects/house?confirm=house").status_code == 404
    assert owner.delete("/projects/house?confirm=wrong").status_code == 422
    assert owner.delete("/projects/house").status_code == 422

    assert owner.delete("/projects/house?confirm=house").status_code == 204
    assert owner.get("/projects/house").status_code == 404
    assert viewer.get("/projects").json() == []
    assert not any(storage.folder.rglob("*.ifc"))
    # The address can be used again.
    assert owner.post("/projects", json={"name": "House", "slug": "house"}).status_code == 201


@needs_database
def test_clash_and_change_results_are_kept_and_reused(migrated, team, monkeypatch):
    """The second view of the same versions reads the kept result; a new upload
    gives a new key, so the result is never out of date."""
    from sqlalchemy import text

    from buildview_api import check_cache, versions_router

    owner, viewer, _ = team
    upload(owner, (CASES / "structure.ifc").read_bytes(), system="Structure", name="s.ifc")
    upload(owner, (CASES / "hvac-crossing.ifc").read_bytes(), name="hvac.ifc")

    opened = []
    real_open = versions_router._open
    monkeypatch.setattr(
        versions_router, "_open", lambda *a: opened.append(a[1].system) or real_open(*a)
    )

    first = viewer.get("/projects/house/clashes").json()
    assert len(first["clashes"]) == 1
    assert sorted(opened) == ["HVAC", "Structure"]
    opened.clear()
    assert viewer.get("/projects/house/clashes").json() == first
    assert opened == []

    # Other settings are a different result.
    exact = viewer.get("/projects/house/clashes?exact=true").json()
    assert exact["method"] == "exact" and opened

    # A new version changes the key: the clash is gone and the change is listed.
    upload(owner, (CASES / "hvac-apart.ifc").read_bytes(), name="hvac.ifc")
    assert viewer.get("/projects/house/clashes").json()["clashes"] == []
    changes = viewer.get("/projects/house/models/HVAC/changes").json()
    opened.clear()
    assert viewer.get("/projects/house/models/HVAC/changes").json() == changes
    assert opened == []

    with migrated.connect() as connection:
        assert connection.scalar(text("SELECT count(*) FROM check_results")) == 4

    # Only the newest results are kept.
    monkeypatch.setattr(check_cache, "KEEP_PER_PROJECT", 2)
    viewer.get("/projects/house/clashes?tolerance_mm=5")
    with migrated.connect() as connection:
        assert connection.scalar(text("SELECT count(*) FROM check_results")) == 2
    owner.delete("/projects/house?confirm=house")
    with migrated.connect() as connection:
        assert connection.scalar(text("SELECT count(*) FROM check_results")) == 0
