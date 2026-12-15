"""Compares two versions of a model: which objects are the same object."""

from dataclasses import dataclass
from typing import Literal

import ifcopenshell

from buildview_api.clashes import Box, element_boxes

#: How far an object may move, in metres, and still count as in the same place.
DEFAULT_TOLERANCE_M = 0.01


@dataclass(frozen=True)
class ModelObject:
    guid: str
    ifc_class: str
    name: str | None
    box: Box


@dataclass(frozen=True)
class Match:
    old: ModelObject
    new: ModelObject
    #: "guid" when the GlobalId is the same, "shape" when it changed but the
    #: class, name and place are the same (for example after a new export).
    by: Literal["guid", "shape"]


@dataclass(frozen=True)
class MatchResult:
    matches: list[Match]
    #: Objects only in the old version.
    only_old: list[ModelObject]
    #: Objects only in the new version.
    only_new: list[ModelObject]


def model_objects(model: ifcopenshell.file) -> list[ModelObject]:
    """Physical objects of a model, with their name and bounding box."""
    objects = []
    for box in element_boxes(model, system="model"):
        element = model.by_guid(box.guid)
        objects.append(
            ModelObject(guid=box.guid, ifc_class=box.ifc_class, name=element.Name, box=box)
        )
    return objects


def same_place(a: Box, b: Box, tolerance_m: float = DEFAULT_TOLERANCE_M) -> bool:
    """True if both corners of the boxes are within the tolerance of each other."""
    corners = zip(a.min + a.max, b.min + b.max, strict=True)
    return all(abs(x - y) <= tolerance_m for x, y in corners)


def match_objects(
    old: list[ModelObject], new: list[ModelObject], tolerance_m: float = DEFAULT_TOLERANCE_M
) -> MatchResult:
    """Pairs up objects of two model versions.

    1. Objects with the same GlobalId are the same object, even if they moved.
    2. Of the rest, an object with the same IFC class and name in the same place
       is the same object with a new GlobalId. Each object is used only once.
    """
    new_by_guid = {item.guid: item for item in new}
    matches = [
        Match(old=item, new=new_by_guid[item.guid], by="guid")
        for item in old
        if item.guid in new_by_guid
    ]
    matched = {match.new.guid for match in matches}

    old_left = [item for item in old if item.guid not in new_by_guid]
    new_left = [item for item in new if item.guid not in matched]
    only_old = []
    for item in old_left:
        twin = next(
            (
                candidate
                for candidate in new_left
                if candidate.ifc_class == item.ifc_class
                and candidate.name == item.name
                and same_place(candidate.box, item.box, tolerance_m)
            ),
            None,
        )
        if twin is None:
            only_old.append(item)
        else:
            matches.append(Match(old=item, new=twin, by="shape"))
            new_left.remove(twin)

    return MatchResult(matches=matches, only_old=only_old, only_new=new_left)


@dataclass(frozen=True)
class Change:
    match: Match
    #: What changed, in plain words, e.g. ["Moved 2.5 m", "Renamed from Wall A"].
    changes: list[str]


@dataclass(frozen=True)
class VersionDiff:
    added: list[ModelObject]
    removed: list[ModelObject]
    changed: list[Change]
    unchanged: int


def describe_changes(match: Match, tolerance_m: float = DEFAULT_TOLERANCE_M) -> list[str]:
    """Lists what is different between the old and new version of one object."""
    old, new = match.old, match.new
    changes = []
    if old.ifc_class != new.ifc_class:
        changes.append(f"Type changed from {old.ifc_class} to {new.ifc_class}")
    if old.name != new.name:
        changes.append(f"Renamed from {old.name or 'no name'}")

    moved = _distance(_center(old.box), _center(new.box))
    if moved > tolerance_m:
        changes.append(f"Moved {_metres(moved)}")
    old_size, new_size = _size(old.box), _size(new.box)
    if any(abs(a - b) > tolerance_m for a, b in zip(old_size, new_size, strict=True)):
        changes.append(f"Size changed from {_dimensions(old_size)} to {_dimensions(new_size)}")
    return changes


def diff_versions(
    old: list[ModelObject], new: list[ModelObject], tolerance_m: float = DEFAULT_TOLERANCE_M
) -> VersionDiff:
    """Objects added, removed and changed between two versions of a model."""
    result = match_objects(old, new, tolerance_m)
    changed, unchanged = [], 0
    for match in result.matches:
        changes = describe_changes(match, tolerance_m)
        if changes:
            changed.append(Change(match=match, changes=changes))
        else:
            unchanged += 1
    return VersionDiff(
        added=result.only_new, removed=result.only_old, changed=changed, unchanged=unchanged
    )


def _center(box: Box) -> tuple[float, float, float]:
    return tuple((low + high) / 2 for low, high in zip(box.min, box.max, strict=True))


def _size(box: Box) -> tuple[float, float, float]:
    return tuple(high - low for low, high in zip(box.min, box.max, strict=True))


def _distance(a, b) -> float:
    return sum((x - y) ** 2 for x, y in zip(a, b, strict=True)) ** 0.5


def _metres(value: float) -> str:
    return f"{value:.2f}".rstrip("0").rstrip(".") + " m"


def _dimensions(size) -> str:
    return " × ".join(f"{value:.2f}".rstrip("0").rstrip(".") for value in size) + " m"
