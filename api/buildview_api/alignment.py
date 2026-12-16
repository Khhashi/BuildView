"""Checks that building systems are placed in the same coordinates.

Models from different firms are often exported with different origins (for
example one at 0,0 and one in map coordinates), or one in the wrong unit. Then no
clashes are found, which looks like good news but is not. This check compares
where each system's objects are and warns when two systems do not share space.
"""

from dataclasses import dataclass
from itertools import combinations

from buildview_api.clashes import Box

#: Systems whose extents are further apart than this are not lined up.
MAX_GAP_M = 5.0


@dataclass(frozen=True)
class Extent:
    system: str
    min: tuple[float, float, float]
    max: tuple[float, float, float]

    @property
    def size(self) -> tuple[float, float, float]:
        return tuple(high - low for low, high in zip(self.min, self.max, strict=True))


def extent(system: str, boxes: list[Box]) -> Extent | None:
    """The box around all of a system's objects, or None if it has none."""
    if not boxes:
        return None
    return Extent(
        system=system,
        min=tuple(min(b.min[i] for b in boxes) for i in range(3)),
        max=tuple(max(b.max[i] for b in boxes) for i in range(3)),
    )


def gap(a: Extent, b: Extent) -> float:
    """Shortest distance between two extents, 0 if they overlap or touch."""
    parts = [max(0.0, a.min[i] - b.max[i], b.min[i] - a.max[i]) for i in range(3)]
    return sum(p * p for p in parts) ** 0.5


def _metres(value: float) -> str:
    if value >= 1000:
        return f"{value / 1000:.1f} km"
    return f"{value:.0f} m"


def alignment_warnings(boxes: dict[str, list[Box]]) -> list[str]:
    """Plain-language warnings about systems that do not seem to line up."""
    extents = [e for system in sorted(boxes) if (e := extent(system, boxes[system]))]
    warnings = []
    for a, b in combinations(extents, 2):
        distance = gap(a, b)
        if distance <= MAX_GAP_M:
            continue
        message = (
            f"{a.system} and {b.system} are {_metres(distance)} apart, so they do not seem "
            "to use the same origin. Clashes between them cannot be found."
        )
        big, small = max(max(a.size), max(b.size)), min(max(a.size), max(b.size))
        if small > 0 and big / small > 500:
            message += " One of them is about 1000 times bigger: check the length unit."
        warnings.append(message)
    return warnings
