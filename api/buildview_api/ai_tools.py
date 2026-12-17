"""The tools the AI assistant may use, and nothing else.

Every tool only reads, and only from the one project the signed-in person asked
about: the project is fixed before the AI starts, and no tool takes a project
as input, so the AI cannot reach another project however it is asked. Each
result carries evidence items with an id such as "finding:3", which the answer
must cite. Ids the tools never returned are not accepted (see ai_answers.py).
"""

import tempfile
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import ifcopenshell
import ifcopenshell.util.element
from sqlalchemy import select
from sqlalchemy.orm import Session

from buildview_api.clashes import clashes_between_systems, element_boxes
from buildview_api.compare import diff_versions, model_objects
from buildview_api.ifc_reader import IfcReadError, open_ifc
from buildview_api.models import Finding, ModelVersion
from buildview_api.storage import ModelStorage

#: Most items a list tool returns, so answers stay short and cheap.
MAX_ITEMS = 25
#: Most property values returned for one object.
MAX_PROPERTIES = 40


@dataclass(frozen=True)
class Evidence:
    """Something in the model data an answer can point to."""

    id: str
    label: str
    #: What the web app can open: a finding number or a model object.
    kind: str
    finding: int | None = None
    system: str | None = None
    guid: str | None = None


@dataclass
class ToolResult:
    data: Any
    evidence: list[Evidence] = field(default_factory=list)


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    #: JSON Schema of the input, as both Claude and Gemini read it.
    parameters: dict
    run: Callable[..., ToolResult]


class ToolError(Exception):
    """The tool could not answer; the message goes back to the AI."""


def _object_evidence(system: str, guid: str, ifc_class: str, name: str | None) -> Evidence:
    label = f"{system}: {name or ifc_class}"
    return Evidence(
        id=f"object:{system}:{guid}", label=label, kind="object", system=system, guid=guid
    )


def _finding_evidence(finding: Finding) -> Evidence:
    return Evidence(
        id=f"finding:{finding.number}",
        label=f"Finding #{finding.number}: {finding.title}",
        kind="finding",
        finding=finding.number,
    )


class ProjectTools:
    """The tools for one project. Make one per question."""

    def __init__(self, session: Session, project_id: uuid.UUID, storage: ModelStorage) -> None:
        self.session = session
        self.project_id = project_id
        self.storage = storage
        self._models: dict[str, ifcopenshell.file] = {}
        self._folder = tempfile.TemporaryDirectory(prefix="buildview-ai-")

    def close(self) -> None:
        self._folder.cleanup()

    # --- Helpers -------------------------------------------------------------

    def _versions(self, system: str | None = None) -> list[ModelVersion]:
        query = select(ModelVersion).where(ModelVersion.project_id == self.project_id)
        if system is not None:
            query = query.where(ModelVersion.system == system)
        return list(self.session.scalars(query.order_by(ModelVersion.system, ModelVersion.version)))

    def _latest(self) -> dict[str, ModelVersion]:
        return {row.system: row for row in self._versions()}

    def _open(self, row: ModelVersion) -> ifcopenshell.file:
        key = f"{row.system}:{row.version}"
        if key not in self._models:
            path = Path(self._folder.name) / f"{uuid.uuid4()}.ifc"
            try:
                path.write_bytes(self.storage.get(row.storage_key))
                self._models[key] = open_ifc(path)
            except (KeyError, IfcReadError) as error:
                raise ToolError(f"{row.system} version {row.version} could not be read.") from error
        return self._models[key]

    # --- Tools ---------------------------------------------------------------

    def list_findings(self, status: str | None = None) -> ToolResult:
        query = select(Finding).where(Finding.project_id == self.project_id)
        if status:
            query = query.where(Finding.status == status)
        rows = list(self.session.scalars(query.order_by(Finding.number.desc()).limit(MAX_ITEMS)))
        data = [
            {
                "evidence_id": f"finding:{f.number}",
                "number": f.number,
                "title": f.title,
                "status": f.status,
                "priority": f.priority,
                "objects": [f"{o.system} {o.ifc_class} {o.guid}" for o in f.objects],
            }
            for f in rows
        ]
        return ToolResult(data, [_finding_evidence(f) for f in rows])

    def get_finding(self, number: int) -> ToolResult:
        finding = self.session.scalar(
            select(Finding).where(
                Finding.project_id == self.project_id, Finding.number == int(number)
            )
        )
        if finding is None:
            raise ToolError(f"There is no finding {number} in this project.")
        evidence = [_finding_evidence(finding)]
        objects = []
        for o in finding.objects:
            item = _object_evidence(o.system, o.guid, o.ifc_class, None)
            evidence.append(item)
            objects.append({"evidence_id": item.id, "system": o.system, "ifc_class": o.ifc_class})
        data = {
            "evidence_id": f"finding:{finding.number}",
            "title": finding.title,
            "description": finding.description,
            "status": finding.status,
            "priority": finding.priority,
            "objects": objects,
            "comments": [c.body for c in finding.comments][-10:],
        }
        return ToolResult(data, evidence)

    def list_clashes(self) -> ToolResult:
        latest = self._latest()
        if len(latest) < 2:
            return ToolResult({"note": "Fewer than two building systems are uploaded."})
        boxes = {s: element_boxes(self._open(row), s) for s, row in latest.items()}
        found = clashes_between_systems(boxes)
        data, evidence = [], []
        for clash in found[:MAX_ITEMS]:
            a = _object_evidence(clash.a.system, clash.a.guid, clash.a.ifc_class, None)
            b = _object_evidence(clash.b.system, clash.b.guid, clash.b.ifc_class, None)
            evidence += [a, b]
            data.append(
                {
                    "a": {"evidence_id": a.id, "ifc_class": clash.a.ifc_class},
                    "b": {"evidence_id": b.id, "ifc_class": clash.b.ifc_class},
                    "overlap_mm": round(clash.overlap_m * 1000),
                }
            )
        return ToolResult(
            {"total": len(found), "shown": len(data), "method": "bounding boxes", "clashes": data},
            evidence,
        )

    def get_object(self, system: str, guid: str) -> ToolResult:
        latest = self._latest()
        if system not in latest:
            raise ToolError(f"There is no building system called {system}.")
        model = self._open(latest[system])
        try:
            element = model.by_guid(str(guid))
        except RuntimeError as error:
            raise ToolError(f"{system} has no object {guid}.") from error
        container = ifcopenshell.util.element.get_container(element)
        properties: dict[str, Any] = {}
        for pset, values in ifcopenshell.util.element.get_psets(element).items():
            for name, value in values.items():
                if name != "id" and len(properties) < MAX_PROPERTIES:
                    properties[f"{pset}.{name}"] = value
        item = _object_evidence(system, guid, element.is_a(), getattr(element, "Name", None))
        data = {
            "evidence_id": item.id,
            "ifc_class": element.is_a(),
            "name": getattr(element, "Name", None),
            "storey": getattr(container, "Name", None) if container else None,
            "properties": properties,
        }
        return ToolResult(data, [item])

    def version_changes(self, system: str) -> ToolResult:
        rows = self._versions(system)
        if len(rows) < 2:
            raise ToolError(f"{system} has fewer than two versions.")
        old, new = rows[-2], rows[-1]
        diff = diff_versions(model_objects(self._open(old)), model_objects(self._open(new)))
        evidence, changed = [], []
        for change in diff.changed[:MAX_ITEMS]:
            o = change.match.new
            item = _object_evidence(system, o.guid, o.ifc_class, o.name)
            evidence.append(item)
            changed.append({"evidence_id": item.id, "changes": change.changes})
        added = []
        for o in diff.added[:MAX_ITEMS]:
            item = _object_evidence(system, o.guid, o.ifc_class, o.name)
            evidence.append(item)
            added.append({"evidence_id": item.id, "ifc_class": o.ifc_class})
        data = {
            "from_version": old.version,
            "to_version": new.version,
            "changed": changed,
            "added": added,
            # Removed objects are not in the newest model, so they cannot be shown.
            "removed": [f"{o.ifc_class} {o.name or ''}".strip() for o in diff.removed][:MAX_ITEMS],
            "unchanged": diff.unchanged,
        }
        return ToolResult(data, evidence)

    def tools(self) -> list[Tool]:
        string = {"type": "string"}
        return [
            Tool(
                "list_findings",
                "List the project's findings (issues the team logged), newest first.",
                {
                    "type": "object",
                    "properties": {
                        "status": {
                            "type": "string",
                            "enum": ["open", "in_progress", "resolved", "closed"],
                        }
                    },
                },
                self.list_findings,
            ),
            Tool(
                "get_finding",
                "One finding with its description, linked model objects and comments.",
                {
                    "type": "object",
                    "properties": {"number": {"type": "integer"}},
                    "required": ["number"],
                },
                self.get_finding,
            ),
            Tool(
                "list_clashes",
                "Clashes between the newest versions of the building systems "
                "(bounding-box check, overlap in mm).",
                {"type": "object", "properties": {}},
                self.list_clashes,
            ),
            Tool(
                "get_object",
                "Class, name, storey and properties of one model object in the newest version.",
                {
                    "type": "object",
                    "properties": {"system": string, "guid": string},
                    "required": ["system", "guid"],
                },
                self.get_object,
            ),
            Tool(
                "version_changes",
                "What changed in a building system's newest version since the one before.",
                {
                    "type": "object",
                    "properties": {"system": string},
                    "required": ["system"],
                },
                self.version_changes,
            ),
        ]
