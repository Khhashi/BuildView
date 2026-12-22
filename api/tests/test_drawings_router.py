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
