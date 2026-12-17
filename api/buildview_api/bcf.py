"""Exporting findings as BCF 2.1, the buildingSMART format for model issues.

A .bcf file is a zip that tools like Solibri, BIMcollab, Revit and ArchiCAD
plugins can open. Each finding becomes a topic with its status, priority, who is
responsible, due date, comments and one viewpoint that selects the finding's
model objects by IFC GlobalId. Topic ids come from the project and finding number,
so exporting again updates the same topics instead of making copies.
"""

import io
import uuid
import zipfile
from datetime import UTC, date, datetime, time
from xml.etree import ElementTree as ET

from buildview_api.models import Finding, Project

VERSION = "2.1"
#: Fixed namespace for BuildView's BCF ids (uuid5 of the project, then the finding).
NAMESPACE = uuid.UUID("5d0e8a3c-8f0b-4c55-9a6c-6a3b0d8f2b11")
STATUS = {
    "open": "Open",
    "in_progress": "In Progress",
    "resolved": "Resolved",
    "closed": "Closed",
}
PRIORITY = {"low": "Low", "medium": "Normal", "high": "High"}


def topic_guid(project: Project, number: int) -> str:
    return str(uuid.uuid5(NAMESPACE, f"{project.id}/finding/{number}"))


def _sub(parent: ET.Element, tag: str, text: str | None = None, **attrs: str) -> ET.Element:
    element = ET.SubElement(parent, tag, attrs)
    if text is not None:
        element.text = text
    return element


def _datetime(value: datetime | date) -> str:
    if not isinstance(value, datetime):
        value = datetime.combine(value, time(12), tzinfo=UTC)
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _xml(root: ET.Element) -> bytes:
    ET.indent(root)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def version_xml() -> bytes:
    root = ET.Element("Version", VersionId=VERSION)
    _sub(root, "DetailedVersion", VERSION)
    return _xml(root)


def project_xml(project: Project) -> bytes:
    root = ET.Element("ProjectExtension")
    _sub(_sub(root, "Project", ProjectId=str(project.id)), "Name", project.name)
    _sub(root, "ExtensionSchema", "")
    return _xml(root)


def markup_xml(project: Project, finding: Finding, viewpoint: str | None, link: str) -> bytes:
    root = ET.Element("Markup")
    topic = _sub(
        root,
        "Topic",
        Guid=topic_guid(project, finding.number),
        TopicType="Clash" if " × " in finding.title else "Issue",
        TopicStatus=STATUS.get(finding.status, "Open"),
    )
    if link:
        _sub(topic, "ReferenceLink", link)
    _sub(topic, "Title", f"#{finding.number} {finding.title}")
    _sub(topic, "Priority", PRIORITY.get(finding.priority, "Normal"))
    _sub(topic, "Index", str(finding.number))
    _sub(topic, "CreationDate", _datetime(finding.created_at))
    _sub(topic, "CreationAuthor", finding.created_by)
    if finding.due_date:
        _sub(topic, "DueDate", _datetime(finding.due_date))
    if finding.assignee:
        _sub(topic, "AssignedTo", finding.assignee)
    if finding.description:
        _sub(topic, "Description", finding.description)
    for index, comment in enumerate(finding.comments):
        element = _sub(
            root,
            "Comment",
            Guid=str(uuid.uuid5(NAMESPACE, f"{topic.get('Guid')}/comment/{index}")),
        )
        _sub(element, "Date", _datetime(comment.created_at))
        _sub(element, "Author", comment.author)
        _sub(element, "Comment", comment.body)
    if viewpoint:
        viewpoints = _sub(root, "Viewpoints", Guid=viewpoint)
        _sub(viewpoints, "Viewpoint", "viewpoint.bcfv")
    return _xml(root)


def viewpoint_xml(guid: str, finding: Finding) -> bytes:
    """Selects the finding's objects; the receiving tool zooms to them."""
    root = ET.Element("VisualizationInfo", Guid=guid)
    components = _sub(root, "Components")
    selection = _sub(components, "Selection")
    for item in finding.objects:
        component = _sub(selection, "Component", IfcGuid=item.guid)
        _sub(component, "OriginatingSystem", item.system)
    _sub(components, "Visibility", DefaultVisibility="true")
    return _xml(root)


def export_bcf(project: Project, findings: list[Finding], web_url: str | None) -> bytes:
    """The .bcf file for these findings, newest last."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("bcf.version", version_xml())
        archive.writestr("project.bcfp", project_xml(project))
        for finding in sorted(findings, key=lambda f: f.number):
            folder = topic_guid(project, finding.number)
            viewpoint = None
            if finding.objects:
                viewpoint = str(uuid.uuid5(NAMESPACE, f"{folder}/viewpoint"))
                archive.writestr(f"{folder}/viewpoint.bcfv", viewpoint_xml(viewpoint, finding))
            link = (
                f"{web_url.rstrip('/')}/projects/{project.slug}/model?finding={finding.number}"
                if web_url
                else ""
            )
            archive.writestr(f"{folder}/markup.bcf", markup_xml(project, finding, viewpoint, link))
    return buffer.getvalue()
