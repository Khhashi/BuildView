"""Measures how long the model checks take on a made-up building.

Run from api/:  python -m scripts.benchmark --bays 16 --floors 6
The building is described in tests/cases/make_grid.py. Results go to the screen
as a Markdown table, so they can be pasted into docs/TESTING.md.
"""

import argparse
import resource
import tempfile
import time
from pathlib import Path

from buildview_api.clashes import clashes_between_systems, element_boxes
from buildview_api.compare import diff_versions, model_objects
from buildview_api.exact import solids_clash, triangles
from buildview_api.ifc_reader import open_ifc, summarize_file
from tests.cases.make_grid import expected_clashes, grid_models


def timed(rows: list, label: str, run):
    start = time.perf_counter()
    result = run()
    rows.append((label, time.perf_counter() - start))
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--bays", type=int, default=16)
    parser.add_argument("--floors", type=int, default=6)
    parser.add_argument("--exact", type=int, default=200, help="Clashes to check exactly")
    args = parser.parse_args()

    rows: list[tuple[str, float]] = []
    models = timed(rows, "Make the models", lambda: grid_models(args.bays, args.floors))
    with tempfile.TemporaryDirectory() as folder:
        paths = {}
        for name, model in models.items():
            paths[name] = Path(folder) / f"{name}.ifc"
            model.write(str(paths[name]))
        size_mb = sum(p.stat().st_size for p in paths.values()) / 1e6
        timed(rows, "Summary of one file (Structure)", lambda: summarize_file(paths["Structure"]))
        opened = timed(rows, "Open the 3 files", lambda: {n: open_ifc(p) for n, p in paths.items()})

    boxes = timed(
        rows, "Bounding boxes", lambda: {n: element_boxes(m, n) for n, m in opened.items()}
    )
    found = timed(rows, "Box clash check", lambda: clashes_between_systems(boxes))
    sample = found[: args.exact]
    exact = timed(
        rows,
        f"Exact check of {len(sample)} clashes",
        lambda: [
            solids_clash(
                triangles(opened[c.a.system], c.a.guid), triangles(opened[c.b.system], c.b.guid)
            )
            for c in sample
        ],
    )
    objects = timed(rows, "Read objects for comparison", lambda: model_objects(opened["HVAC"]))
    timed(rows, "Compare a version with itself", lambda: diff_versions(objects, objects))

    total = sum(len(b) for b in boxes.values())
    peak_mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    expected = expected_clashes(args.bays, args.floors)
    print(
        f"\n{args.floors} floors × {args.bays} × {args.bays} bays: {total} objects, "
        f"{size_mb:.1f} MB of IFC, {len(found)} clashes (expected {expected}), "
        f"{sum(exact)} of {len(sample)} confirmed exactly. Peak memory {peak_mb:.0f} MB.\n"
    )
    print("| Step | Seconds |\n|---|---|")
    for label, seconds in rows:
        print(f"| {label} | {seconds:.2f} |")


if __name__ == "__main__":
    main()
