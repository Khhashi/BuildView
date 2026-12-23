"""The project, member and finding endpoints, with a real database."""

import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from buildview_api.auth import User, current_user
from buildview_api.db import get_session
from buildview_api.main import app
from buildview_api.models import ModelVersion, Project
from tests.conftest import needs_database

GUID_A = "2O2Fr$t4X7Zf8NOew3FLOH"
GUID_B = "1hqIFTRjfV6AWq_bMtnZwI"


@pytest.fixture
def as_user(migrated):
    """as_user("kari@example.com") gives a client signed in as that person."""
    make_session = sessionmaker(migrated, expire_on_commit=False)

    def session():
        with make_session() as s:
            yield s

    app.dependency_overrides[get_session] = session

    def client_for(email: str) -> TestClient:
        client = TestClient(app)
        client.headers["X-Test-User"] = email
        return client

    def fake_user(request: Request) -> User:
        email = request.headers["X-Test-User"]
        return User(id=email, email=email, name=email)

    app.dependency_overrides[current_user] = fake_user
    yield client_for
    app.dependency_overrides.clear()


def make_project(client, slug="house"):
    response = client.post("/projects", json={"name": "House", "slug": slug})
    assert response.status_code == 201, response.text
    return response.json()


@needs_database
def test_needs_sign_in():
    response = TestClient(app).get("/projects")
    assert response.status_code in (401, 503)


@needs_database
def test_the_maker_owns_the_project_and_others_cannot_see_it(as_user):
    owner = as_user("owner@example.com")
    stranger = as_user("stranger@example.com")

    project = make_project(owner)
    assert project == {"slug": "house", "name": "House", "description": "", "role": "owner"}
    assert owner.get("/projects").json() == [
        {**project, "systems": 0, "versions": 0, "open_findings": 0}
    ]

    assert stranger.get("/projects").json() == []
    assert stranger.get("/projects/house").status_code == 404
    assert stranger.get("/projects/house/findings").status_code == 404
    assert stranger.get("/projects/nothing-here").status_code == 404


@needs_database
def test_web_addresses_are_unique_and_checked(as_user):
    owner = as_user("owner@example.com")
    make_project(owner)

    assert owner.post("/projects", json={"name": "Other", "slug": "house"}).status_code == 409
    assert owner.post("/projects", json={"name": "Bad", "slug": "Bad Slug!"}).status_code == 422
    made = owner.post("/projects", json={"name": "Main Street 12 – Block B"})
    assert made.json()["slug"] == "main-street-12-block-b"


@needs_database
def test_owners_manage_members_and_keep_one_owner(as_user):
    owner = as_user("owner@example.com")
    editor = as_user("editor@example.com")
    make_project(owner)

    added = owner.put(
        "/projects/house/members", json={"email": "Editor@Example.com", "role": "editor"}
    )
    assert added.json() == {"email": "editor@example.com", "role": "editor"}
    assert editor.get("/projects/house").json()["role"] == "editor"

    # Editors may not manage members.
    assert (
        editor.put(
            "/projects/house/members", json={"email": "x@example.com", "role": "viewer"}
        ).status_code
        == 404
    )
    # The last owner stays.
    assert (
        owner.put(
            "/projects/house/members", json={"email": "owner@example.com", "role": "viewer"}
        ).status_code
        == 422
    )
    assert owner.delete("/projects/house/members/owner@example.com").status_code == 422
    assert (
        owner.put("/projects/house/members", json={"email": "nope", "role": "viewer"}).status_code
        == 422
    )

    assert owner.delete("/projects/house/members/editor@example.com").status_code == 204
    assert editor.get("/projects/house").status_code == 404
    assert owner.delete("/projects/house/members/editor@example.com").status_code == 404


@needs_database
def test_editors_work_on_findings_and_viewers_only_read(as_user):
    owner = as_user("owner@example.com")
    viewer = as_user("viewer@example.com")
    make_project(owner)
    owner.put("/projects/house/members", json={"email": "viewer@example.com", "role": "viewer"})

    made = owner.post(
        "/projects/house/findings",
        json={"title": "Pipe in wall", "objects": [{"system": "HVAC", "guid": GUID_A}]},
    )
    assert made.status_code == 201
    assert made.json()["number"] == 1
    assert made.json()["objects"] == [{"system": "HVAC", "guid": GUID_A, "ifc_class": ""}]

    changed = owner.patch(
        "/projects/house/findings/1", json={"priority": "high", "status": "in_progress"}
    )
    assert (changed.json()["priority"], changed.json()["status"]) == ("high", "in_progress")
    assert owner.patch("/projects/house/findings/1", json={"status": "done"}).status_code == 422

    commented = owner.post("/projects/house/findings/1/comments", json={"body": "Move the pipe"})
    assert commented.status_code == 201
    assert [c["body"] for c in commented.json()["comments"]] == ["Move the pipe"]
    assert owner.post("/projects/house/findings/1/comments", json={"body": "  "}).status_code == 422

    listed = viewer.get("/projects/house/findings").json()
    assert [(f["number"], f["comment_count"]) for f in listed] == [(1, 1)]
    assert (
        viewer.get("/projects/house/findings/1").json()["comments"][0]["author"]
        == "owner@example.com"
    )
    assert viewer.get("/projects/house/findings/2").status_code == 404

    assert viewer.post("/projects/house/findings", json={"title": "x"}).status_code == 404
    assert viewer.patch("/projects/house/findings/1", json={"status": "closed"}).status_code == 404
    assert (
        viewer.post("/projects/house/findings/1/comments", json={"body": "hi"}).status_code == 404
    )


@needs_database
def test_findings_from_a_clash_and_a_change(as_user):
    owner = as_user("owner@example.com")
    make_project(owner)

    clash = {
        "a": {"system": "HVAC", "guid": GUID_A, "ifc_class": "IfcDuctSegment"},
        "b": {"system": "Structure", "guid": GUID_B, "ifc_class": "IfcBeam"},
        "overlap_mm": 84.4,
    }
    from_clash = owner.post("/projects/house/findings/from-clash", json=clash).json()
    assert from_clash["title"] == "Duct segment × Beam: 84 mm overlap"
    assert {o["system"] for o in from_clash["objects"]} == {"HVAC", "Structure"}

    change = {
        "system": "Architecture",
        "kind": "changed",
        "item": {
            "ifc_class": "IfcSpace",
            "name": "kitchen",
            "new_guid": GUID_A,
            "changes": ["Moved 1 m"],
        },
    }
    from_change = owner.post("/projects/house/findings/from-change", json=change).json()
    assert from_change["title"] == "kitchen: Moved 1 m"
    assert from_change["number"] == 2

    missing = {**change, "item": {"ifc_class": "IfcSpace", "guid": GUID_A}}
    assert owner.post("/projects/house/findings/from-change", json=missing).status_code == 422
    bad_guid = {**clash, "a": {**clash["a"], "guid": "short"}}
    assert owner.post("/projects/house/findings/from-clash", json=bad_guid).status_code == 422


@needs_database
def test_editors_edit_findings_and_set_who_is_responsible(as_user):
    owner = as_user("owner@example.com")
    editor = as_user("editor@example.com")
    viewer = as_user("viewer@example.com")
    make_project(owner)
    owner.put("/projects/house/members", json={"email": "editor@example.com", "role": "editor"})
    owner.put("/projects/house/members", json={"email": "viewer@example.com", "role": "viewer"})
    owner.post("/projects/house/findings", json={"title": "Pipe in wall", "description": "Old"})

    changed = editor.patch(
        "/projects/house/findings/1",
        json={
            "title": " Pipe through wall W2 ",
            "description": "Seen on level 2.",
            "assignee": "Editor@Example.com",
            "due_date": "2027-01-15",
        },
    ).json()
    assert changed["title"] == "Pipe through wall W2"
    assert changed["description"] == "Seen on level 2."
    assert (changed["assignee"], changed["due_date"]) == ("editor@example.com", "2027-01-15")

    # Fields that are not sent stay; null clears.
    kept = editor.patch("/projects/house/findings/1", json={"status": "in_progress"}).json()
    assert (kept["assignee"], kept["due_date"], kept["status"]) == (
        "editor@example.com",
        "2027-01-15",
        "in_progress",
    )
    cleared = editor.patch(
        "/projects/house/findings/1", json={"assignee": None, "due_date": None}
    ).json()
    assert (cleared["assignee"], cleared["due_date"]) == (None, None)

    outsider = editor.patch("/projects/house/findings/1", json={"assignee": "x@example.com"})
    assert outsider.status_code == 422
    assert editor.patch("/projects/house/findings/1", json={"title": "  "}).status_code == 422
    assert viewer.patch("/projects/house/findings/1", json={"title": "Mine"}).status_code == 404
    listed = viewer.get("/projects/house/findings").json()[0]
    assert listed["title"] == "Pipe through wall W2" and listed["assignee"] is None


@needs_database
def test_the_maker_or_an_owner_deletes_a_finding(as_user):
    owner = as_user("owner@example.com")
    editor = as_user("editor@example.com")
    make_project(owner)
    owner.put("/projects/house/members", json={"email": "editor@example.com", "role": "editor"})
    owner.post("/projects/house/findings", json={"title": "Owner's finding"})
    editor.post("/projects/house/findings", json={"title": "Editor's finding"})
    editor.post("/projects/house/findings/2/comments", json={"body": "Note"})

    assert editor.delete("/projects/house/findings/1").status_code == 404
    assert editor.delete("/projects/house/findings/2").status_code == 204
    assert owner.delete("/projects/house/findings/1").status_code == 204
    assert owner.get("/projects/house/findings").json() == []
    assert owner.delete("/projects/house/findings/1").status_code == 404
    # Numbers are not reused.
    made = owner.post("/projects/house/findings", json={"title": "New"}).json()
    assert made["number"] == 3


@needs_database
def test_the_project_list_counts_systems_versions_and_open_findings(as_user, migrated):
    owner = as_user("owner@example.com")
    make_project(owner)
    make_project(owner, slug="empty")
    for title in ("Pipe in wall", "Duct in beam", "Old note"):
        made = owner.post(
            "/projects/house/findings",
            json={"title": title, "objects": [{"system": "HVAC", "guid": GUID_A}]},
        )
        assert made.status_code == 201, made.text
    for number, status in ((2, "in_progress"), (3, "closed")):
        changed = owner.patch(f"/projects/house/findings/{number}", json={"status": status})
        assert changed.status_code == 200, changed.text
    with sessionmaker(migrated)() as session:
        house = session.scalar(select(Project).where(Project.slug == "house"))
        assert house is not None
        for system, version in (("HVAC", 1), ("HVAC", 2), ("Architecture", 1)):
            session.add(
                ModelVersion(
                    project_id=house.id,
                    system=system,
                    version=version,
                    file_name=f"{system}.ifc",
                    size_bytes=1,
                    storage_key=f"{system}-{version}",
                    uploaded_by="owner@example.com",
                )
            )
        session.commit()

    counts = {
        p["slug"]: (p["systems"], p["versions"], p["open_findings"])
        for p in owner.get("/projects").json()
    }
    assert counts == {"house": (2, 3, 2), "empty": (0, 0, 0)}
