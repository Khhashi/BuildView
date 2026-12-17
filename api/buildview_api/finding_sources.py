"""Makes findings from clash and comparison results, in the shapes the API returns
(POST /clashes/boxes and POST /models/compare)."""

import re
import uuid
from typing import Literal

from sqlalchemy.orm import Session

from buildview_api.findings import create_finding
from buildview_api.models import Finding


def readable_class(ifc_class: str) -> str:
    """ "IfcDuctSegment" → "Duct segment"."""
    words = re.findall(r"[A-Z][a-z0-9]*", re.sub(r"^Ifc", "", ifc_class))
    return " ".join(words).capitalize() if words else ifc_class


def clash_title(clash: dict) -> str:
    a, b = clash["a"], clash["b"]
    return (
        f"{readable_class(a['ifc_class'])} × {readable_class(b['ifc_class'])}: "
        f"{round(clash['overlap_mm'])} mm overlap"
    )


def clash_description(clash: dict) -> str:
    a, b = clash["a"], clash["b"]
    return (
        f"{a['system']} {a['ifc_class']} {a['guid']} overlaps "
        f"{b['system']} {b['ifc_class']} {b['guid']} by {clash['overlap_mm']} mm."
    )


def finding_from_clash(session: Session, project_id: uuid.UUID, email: str, clash: dict) -> Finding:
    """A finding for one clash, linked to both objects. Needs the editor role."""
    objects = [
        (side["system"], side["guid"], side["ifc_class"]) for side in (clash["a"], clash["b"])
    ]
    return create_finding(
        session, project_id, email, clash_title(clash), clash_description(clash), objects
    )


ChangeKind = Literal["added", "changed", "removed"]


def change_title(kind: ChangeKind, item: dict) -> str:
    name = item.get("name") or readable_class(item["ifc_class"])
    if kind == "changed":
        return f"{name}: {'; '.join(item['changes'])}"
    return f"{kind.capitalize()}: {name}"


def finding_from_change(
    session: Session, project_id: uuid.UUID, email: str, system: str, kind: ChangeKind, item: dict
) -> Finding:
    """A finding for one change between model versions. Added and changed objects are
    linked as they are in the new version, removed ones as they were in the old one."""
    guid = item["new_guid"] if kind == "changed" else item["guid"]
    description = f"{kind.capitalize()} in {system} ({item['ifc_class']} {guid})."
    return create_finding(
        session,
        project_id,
        email,
        change_title(kind, item),
        description,
        [(system, guid, item["ifc_class"])],
    )
