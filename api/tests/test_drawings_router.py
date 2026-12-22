"""Uploading, listing, linking and deleting drawings, with a real database."""

from urllib.parse import urlparse

from tests.conftest import needs_database
from tests.test_versions_router import as_user, storage, team  # noqa: F401

PDF = b"%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n"
PNG = b"\x89PNG\r\n\x1a\n" + b"\0" * 32


def add(client, data: bytes, name="Ground floor plan", file_name="plan.pdf"):
    return client.post(
        "/projects/house/drawings",
        data={"name": name},
        files={"file": (file_name, data, "application/octet-stream")},
    )


@needs_database
def test_editors_add_drawings_and_members_open_them(team):  # noqa: F811
    owner, viewer, stranger = team

    made = add(owner, PDF)
    assert made.status_code == 201, made.text
    drawing = made.json()
    assert (drawing["name"], drawing["content_type"], drawing["size_bytes"]) == (
        "Ground floor plan",
        "application/pdf",
        len(PDF),
    )
    add(owner, PNG, name="  Roof   sketch ", file_name="roof.png")

    listed = viewer.get("/projects/house/drawings").json()
    assert [(d["name"], d["content_type"]) for d in listed] == [
        ("Ground floor plan", "application/pdf"),
        ("Roof sketch", "image/png"),
    ]

    link = viewer.get(f"/projects/house/drawings/{drawing['id']}/link").json()
    url = urlparse(link["url"])
    opened = viewer.get(f"{url.path}?{url.query}")
    assert opened.status_code == 200
    assert opened.content == PDF
    assert opened.headers["content-type"] == "application/pdf"
    assert opened.headers["x-content-type-options"] == "nosniff"

    assert add(viewer, PDF).status_code == 404
    assert stranger.get("/projects/house/drawings").status_code == 404


@needs_database
def test_only_pdf_png_and_jpeg_by_their_bytes(team):  # noqa: F811
    owner, _, _ = team
    refused = add(owner, b"<svg></svg>", file_name="plan.pdf")
    assert refused.status_code == 415
    assert add(owner, PDF, name="   ").status_code == 422
    assert owner.get("/projects/house/drawings").json() == []


@needs_database
def test_deleting_a_drawing_removes_its_file(team, storage):  # noqa: F811
    owner, viewer, _ = team
    drawing = add(owner, PDF).json()
    assert viewer.delete(f"/projects/house/drawings/{drawing['id']}").status_code == 404
    assert owner.delete(f"/projects/house/drawings/{drawing['id']}").status_code == 204
    assert owner.get("/projects/house/drawings").json() == []
    assert list((storage.folder).rglob("*.pdf")) == []
    assert owner.get(f"/projects/house/drawings/{drawing['id']}/link").status_code == 404


class BrokenStorage:
    """Storage whose writes and deletes fail, like a full disk or an outage."""

    def __init__(self, inner):
        self.inner = inner

    def __getattr__(self, name):
        return getattr(self.inner, name)

    def put(self, key, data, content_type):
        raise OSError("disk full")

    def delete(self, key):
        raise OSError("storage down")


@needs_database
def test_storage_failures_are_clear_and_keep_the_drawing(team, storage):  # noqa: F811
    from buildview_api.main import app
    from buildview_api.versions_router import get_storage

    owner, _, _ = team
    drawing = add(owner, PDF).json()
    app.dependency_overrides[get_storage] = lambda: BrokenStorage(storage)

    assert add(owner, PDF, name="Second").status_code == 503
    assert owner.delete(f"/projects/house/drawings/{drawing['id']}").status_code == 503
    assert [d["name"] for d in owner.get("/projects/house/drawings").json()] == [
        "Ground floor plan"
    ]


@needs_database
def test_deleting_the_project_removes_its_drawing_files(team, storage):  # noqa: F811
    owner, _, _ = team
    add(owner, PDF)
    assert list(storage.folder.rglob("*.pdf"))
    assert owner.delete("/projects/house?confirm=house").status_code == 204
    assert list(storage.folder.rglob("*.pdf")) == []


GUID = "2O2Fr$t4X7Zf8NOew3FLOH"


@needs_database
def test_findings_pinned_to_a_drawing(team, as_user):  # noqa: F811
    owner, viewer, _ = team
    drawing = add(owner, PDF).json()
    pin = {"drawing_id": drawing["id"], "page": 2, "x": 0.25, "y": 0.75}

    made = owner.post("/projects/house/findings", json={"title": "Door too narrow", "pin": pin})
    assert made.status_code == 201, made.text
    assert made.json()["pin"] == pin
    assert made.json()["objects"] == []
    plain = owner.post(
        "/projects/house/findings",
        json={"title": "Pipe", "objects": [{"system": "HVAC", "guid": GUID}]},
    )
    assert plain.json()["pin"] is None

    listed = viewer.get("/projects/house/findings").json()
    assert {f["title"]: f["pin"] for f in listed} == {"Door too narrow": pin, "Pipe": None}
    assert viewer.get("/projects/house/findings/1").json()["pin"] == pin

    # Deleting the drawing keeps the finding and drops its pin.
    assert owner.delete(f"/projects/house/drawings/{drawing['id']}").status_code == 204
    assert owner.get("/projects/house/findings/1").json()["pin"] is None


@needs_database
def test_pins_must_be_on_a_page_of_this_projects_drawing(team, as_user):  # noqa: F811
    owner, _, _ = team
    other = as_user("other@example.com")
    assert other.post("/projects", json={"name": "Shed", "slug": "shed"}).status_code == 201
    theirs = other.post(
        "/projects/shed/drawings",
        data={"name": "Shed plan"},
        files={"file": ("plan.pdf", PDF, "application/pdf")},
    ).json()
    mine = add(owner, PDF).json()

    def pinned(pin):
        return owner.post("/projects/house/findings", json={"title": "X", "pin": pin})

    elsewhere = pinned({"drawing_id": theirs["id"], "page": 1, "x": 0.5, "y": 0.5})
    assert elsewhere.status_code == 422
    assert "not in this project" in elsewhere.json()["detail"]
    for bad in ({"page": 0, "x": 0.5, "y": 0.5}, {"page": 1, "x": 1.5, "y": 0.5}):
        assert pinned({"drawing_id": mine["id"], **bad}).status_code == 422
    assert owner.get("/projects/house/findings").json() == []
