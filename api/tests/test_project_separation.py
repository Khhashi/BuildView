"""Projects are kept apart: a member of one project gets nothing from another,
whatever ids, numbers or names they try. Outsiders always get 404, so they cannot
tell which projects, findings or versions exist."""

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
from tests.conftest import needs_database

CASES = Path(__file__).parent / "cases"
GUID = "0WALL000000000000000AA"


@pytest.fixture
def two_projects(migrated, tmp_path):
    """Alice owns "alpha" and Bob owns "beta", each with a finding and a model."""
    make_session = sessionmaker(migrated, expire_on_commit=False)

    def session():
        with make_session() as s:
            yield s

    def fake_user(request: Request) -> User:
        email = request.headers["X-Test-User"]
        return User(id=email, email=email, name=email)

    storage = LocalStorage(tmp_path / "files", "http://testserver", key=b"k" * 32)
    app.dependency_overrides[get_session] = session
    app.dependency_overrides[current_user] = fake_user
    app.dependency_overrides[get_storage] = lambda: storage

    def client(email: str) -> TestClient:
        c = TestClient(app)
        c.headers["X-Test-User"] = email
        return c

    alice, bob = client("alice@example.com"), client("bob@example.com")
    structure = (CASES / "structure.ifc").read_bytes()
    for person, slug in ((alice, "alpha"), (bob, "beta")):
        assert person.post("/projects", json={"name": slug, "slug": slug}).status_code == 201
        made = person.post(f"/projects/{slug}/findings", json={"title": f"{slug} secret"})
        assert made.status_code == 201
        uploaded = person.post(
            f"/projects/{slug}/models",
            data={"system": "Structure"},
            files={"file": ("s.ifc", structure, "application/octet-stream")},
        )
        assert uploaded.status_code == 201
    yield alice, bob, storage
    app.dependency_overrides.clear()


READS = [
    "/projects/beta",
    "/projects/beta/members",
    "/projects/beta/findings",
    "/projects/beta/findings/1",
    "/projects/beta/models",
    "/projects/beta/models/Structure/1/link",
    "/projects/beta/models/Structure/changes",
    "/projects/beta/clashes",
]


@needs_database
@pytest.mark.parametrize("path", READS)
def test_members_of_one_project_cannot_read_another(two_projects, path):
    alice, _, _ = two_projects

    response = alice.get(path)

    assert response.status_code == 404
    assert "secret" not in response.text


@needs_database
def test_missing_and_forbidden_projects_answer_the_same(two_projects):
    alice, _, _ = two_projects

    forbidden = alice.get("/projects/beta/findings")
    missing = alice.get("/projects/does-not-exist/findings")

    assert (forbidden.status_code, forbidden.json()) == (missing.status_code, missing.json())


@needs_database
def test_members_of_one_project_cannot_change_another(two_projects):
    alice, bob, _ = two_projects
    structure = (CASES / "structure.ifc").read_bytes()

    attempts = [
        alice.post("/projects/beta/findings", json={"title": "x"}),
        alice.patch("/projects/beta/findings/1", json={"status": "closed"}),
        alice.post("/projects/beta/findings/1/comments", json={"body": "hi"}),
        alice.put("/projects/beta/members", json={"email": "alice@example.com", "role": "owner"}),
        alice.delete("/projects/beta/members/bob@example.com"),
        alice.post(
            "/projects/beta/models",
            data={"system": "Structure"},
            files={"file": ("s.ifc", structure, "application/octet-stream")},
        ),
    ]

    assert [a.status_code for a in attempts] == [404] * len(attempts)
    finding = bob.get("/projects/beta/findings/1").json()
    assert (finding["status"], finding["comment_count"]) == ("open", 0)
    assert [m["email"] for m in bob.get("/projects/beta/members").json()] == ["bob@example.com"]
    assert len(bob.get("/projects/beta/models").json()) == 1


@needs_database
def test_finding_numbers_are_per_project(two_projects):
    alice, bob, _ = two_projects

    # Both projects have a finding 1; each person sees only their own.
    assert alice.get("/projects/alpha/findings/1").json()["title"] == "alpha secret"
    assert bob.get("/projects/beta/findings/1").json()["title"] == "beta secret"


@needs_database
def test_file_links_only_reach_their_own_file(two_projects):
    alice, bob, storage = two_projects

    link = alice.get("/projects/alpha/models/Structure/1/link").json()["url"]
    path = link.removeprefix("http://testserver")
    assert alice.get(path).status_code == 200

    # Pointing the signed link at Bob's file breaks the signature.
    alpha_key = path.split("/local-files/")[1].split("?")[0]
    keys = [str(p.relative_to(storage.folder)) for p in storage.folder.rglob("*.ifc")]
    bob_key = next(key for key in keys if key != alpha_key)
    assert bob.get("/projects/beta/models").status_code == 200
    assert alice.get(path.replace(alpha_key, bob_key)).status_code == 404


@needs_database
def test_slugs_with_tricks_do_not_reach_other_projects(two_projects):
    alice, _, _ = two_projects

    for slug in ["beta%2F..%2Falpha", "BETA", "beta%00", "alpha%2Fbeta"]:
        response = alice.get(f"/projects/{slug}/findings")
        assert response.status_code == 404, slug


@needs_database
def test_characters_the_database_cannot_store_are_refused(two_projects):
    alice, _, _ = two_projects

    assert alice.delete("/projects/alpha/members/x%00@example.com").status_code in (404, 422)
    comment = alice.post("/projects/alpha/findings/1/comments", json={"body": "a\u0000b"})
    assert comment.status_code == 422
