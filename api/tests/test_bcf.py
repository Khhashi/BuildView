"""Findings exported as BCF 2.1 (see bcf.py)."""

import io
import zipfile
from xml.etree import ElementTree as ET

from tests.conftest import needs_database
from tests.test_projects_router import as_user, make_project  # noqa: F401

DUCT = "0DUCT00000000000000000"
WALL = "0WALL000000000000000AA"


def xml(data: bytes) -> ET.Element:
    return ET.fromstring(data)  # noqa: S314 - our own export, not outside input


def read(response):
    archive = zipfile.ZipFile(io.BytesIO(response.content))
    return {name: archive.read(name) for name in archive.namelist()}


def topics(files):
    return {
        name.split("/")[0]: xml(data)
        for name, data in files.items()
        if name.endswith("/markup.bcf")
    }


@needs_database
def test_findings_become_bcf_topics_with_viewpoints(as_user, monkeypatch):  # noqa: F811
    monkeypatch.setenv("WEB_APP_URL", "https://app.example")
    owner = as_user("owner@example.com")
    make_project(owner)
    owner.post(
        "/projects/house/findings",
        json={
            "title": "Duct segment × Wall: 84 mm overlap",
            "description": "Seen on level 2.",
            "objects": [
                {"system": "HVAC", "guid": DUCT, "ifc_class": "IfcDuctSegment"},
                {"system": "Structure", "guid": WALL, "ifc_class": "IfcWall"},
            ],
        },
    )
    owner.patch(
        "/projects/house/findings/1",
        json={
            "status": "in_progress",
            "priority": "high",
            "assignee": "owner@example.com",
            "due_date": "2027-01-15",
        },
    )
    owner.post("/projects/house/findings/1/comments", json={"body": "Lower the duct & check."})
    owner.post("/projects/house/findings", json={"title": "Check the stairs"})

    response = owner.get("/projects/house/findings.bcf")

    assert response.status_code == 200
    assert 'filename="house-findings.bcf"' in response.headers["content-disposition"]
    files = read(response)
    version = xml(files["bcf.version"])
    assert version.get("VersionId") == "2.1"
    assert xml(files["project.bcfp"]).findtext("Project/Name") == "House"

    by_title = {t.findtext("Topic/Title"): (g, t) for g, t in topics(files).items()}
    guid, clash = by_title["#1 Duct segment × Wall: 84 mm overlap"]
    topic = clash.find("Topic")
    assert (topic.get("TopicType"), topic.get("TopicStatus")) == ("Clash", "In Progress")
    assert topic.findtext("Priority") == "High"
    assert topic.findtext("AssignedTo") == "owner@example.com"
    assert topic.findtext("DueDate") == "2027-01-15T12:00:00Z"
    assert topic.findtext("ReferenceLink") == "https://app.example/projects/house/model?finding=1"
    assert clash.findtext("Comment/Comment") == "Lower the duct & check."
    viewpoint = xml(files[f"{guid}/viewpoint.bcfv"])
    assert {c.get("IfcGuid") for c in viewpoint.iter("Component")} == {DUCT, WALL}
    assert {c.findtext("OriginatingSystem") for c in viewpoint.iter("Component")} == {
        "HVAC",
        "Structure",
    }
    assert clash.find("Viewpoints").get("Guid") == viewpoint.get("Guid")

    guid2, plain = by_title["#2 Check the stairs"]
    assert plain.find("Topic").get("TopicType") == "Issue"
    assert plain.find("Viewpoints") is None
    assert f"{guid2}/viewpoint.bcfv" not in files

    # The same finding keeps its topic id, so exporting again updates it.
    again = topics(read(owner.get("/projects/house/findings.bcf")))
    assert set(again) == {guid, guid2}

    only_open = topics(read(owner.get("/projects/house/findings.bcf?status=open")))
    assert set(only_open) == {guid2}
    assert owner.get("/projects/house/findings.bcf?status=done").status_code == 422


@needs_database
def test_only_members_can_export(as_user):  # noqa: F811
    owner = as_user("owner@example.com")
    make_project(owner)
    assert as_user("stranger@example.com").get("/projects/house/findings.bcf").status_code == 404
