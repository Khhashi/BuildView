"""Turn the demo IFC models into a GLB file and a clash results JSON file.

Example:
    python prepare.py --arch Duplex_A.ifc \
        --services Heating=Duplex_MEP.ifc Plumbing=Duplex_Plumbing.ifc --out out/
"""

import argparse
import json
import multiprocessing
from pathlib import Path

import ifcopenshell
import ifcopenshell.geom
import numpy as np
import trimesh

from clashes import Element, find_clashes, group_clashes

HOST_TYPES = {"IfcWall", "IfcWallStandardCase", "IfcSlab", "IfcRoof", "IfcBeam", "IfcMember", "IfcFooting"}
SERVICE_TYPES = {"IfcFlowSegment", "IfcPipeSegment", "IfcDuctSegment"}
SKIP_TYPES = {"IfcSpace", "IfcOpeningElement", "IfcAnnotation", "IfcSite", "IfcGrid",
              "IfcVirtualElement", "IfcFurnishingElement", "IfcCovering"}
# IFC uses Z up, glTF uses Y up.
Z_UP_TO_Y_UP = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], dtype=np.float32)


def layer_for(ifc_type: str, name: str, discipline: str | None) -> str:
    if discipline:
        return "ducts" if "duct" in name.lower() else "pipes"
    if ifc_type in ("IfcWall", "IfcWallStandardCase"):
        return "walls"
    if ifc_type in ("IfcSlab", "IfcRoof"):
        return "roof" if "roof" in name.lower() else "floors"
    return {"IfcWindow": "windows", "IfcDoor": "doors"}.get(ifc_type, "other")


def read_model(path: Path, discipline: str | None) -> list[dict]:
    """Read every visible element of an IFC file with world coordinates."""
    model = ifcopenshell.open(str(path))
    settings = ifcopenshell.geom.settings()
    settings.set("use-world-coords", True)
    iterator = ifcopenshell.geom.iterator(settings, model, multiprocessing.cpu_count())
    elements = []
    if not iterator.initialize():
        return elements
    while True:
        shape = iterator.get()
        element = model.by_id(shape.id)
        faces = np.array(shape.geometry.faces, dtype=np.int32).reshape(-1, 3)
        if element.is_a() not in SKIP_TYPES and len(faces):
            verts = np.array(shape.geometry.verts, dtype=np.float32).reshape(-1, 3)
            storey = None
            if getattr(element, "ContainedInStructure", None):
                storey = element.ContainedInStructure[0].RelatingStructure.Name
            elements.append({
                "guid": element.GlobalId, "type": element.is_a(), "name": element.Name or "",
                "storey": storey, "discipline": discipline, "verts": verts, "faces": faces,
            })
        if not iterator.next():
            return elements


def remove_copies(items: list[dict]) -> list[dict]:
    """Drop objects that appear in more than one file, by ID or by identical position.

    Services files often copy each other's pipes with new IDs. The file listed last wins.
    """
    unique: dict = {}
    for item in items:
        box = (item["verts"].min(axis=0).round(3).tobytes(), item["verts"].max(axis=0).round(3).tobytes())
        key = ("box", item["type"], box) if item["discipline"] else ("guid", item["guid"])
        unique.pop(key, None)
        unique[key] = item
    return list({item["guid"]: item for item in unique.values()}.values())


def to_element(item: dict) -> Element:
    return Element(item["guid"], item["type"], item["name"], item["storey"], item["discipline"] or "",
                   item["verts"].min(axis=0), item["verts"].max(axis=0))


def build_glb(items: list[dict], highlight: set[str]) -> trimesh.Scene:
    """One mesh per layer, plus one node per clash object so the viewer can select it."""
    layers: dict[str, list[trimesh.Trimesh]] = {}
    scene = trimesh.Scene()
    for item in items:
        mesh = trimesh.Trimesh(item["verts"] @ Z_UP_TO_Y_UP.T, item["faces"], process=False)
        if item["guid"] in highlight:
            scene.add_geometry(mesh, node_name=item["guid"], geom_name=item["guid"])
        else:
            layers.setdefault(layer_for(item["type"], item["name"], item["discipline"]), []).append(mesh)
    for name, meshes in layers.items():
        scene.add_geometry(trimesh.util.concatenate(meshes), node_name=name, geom_name=name)
    return scene


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--arch", type=Path, required=True, help="Architecture IFC file")
    parser.add_argument("--services", nargs="+", required=True, help="Name=path for each services IFC file")
    parser.add_argument("--out", type=Path, default=Path("out"))
    parser.add_argument("--tolerance", type=float, default=0.02, help="Minimum overlap in metres")
    args = parser.parse_args()

    items = read_model(args.arch, None)
    for entry in args.services:
        discipline, _, path = entry.partition("=")
        items += read_model(Path(path), discipline)
    items = remove_copies(items)

    hosts = [to_element(i) for i in items if not i["discipline"] and i["type"] in HOST_TYPES]
    services = [to_element(i) for i in items if i["discipline"] and i["type"] in SERVICE_TYPES]
    hits = find_clashes(hosts, services, args.tolerance)
    groups = group_clashes(hits)
    for group in groups:
        group["center"] = [float(v) for v in Z_UP_TO_Y_UP @ np.array(group["center"])]

    args.out.mkdir(parents=True, exist_ok=True)
    highlight = {guid for group in groups for guid in group["objects"]}
    build_glb(items, highlight).export(args.out / "model.glb")
    report = {"tolerance": args.tolerance, "hits": len(hits), "groups": groups}
    (args.out / "clashes.json").write_text(json.dumps(report, indent=2))
    print(f"{len(items)} objects, {len(hits)} hits in {len(groups)} groups -> {args.out}")


if __name__ == "__main__":
    main()
