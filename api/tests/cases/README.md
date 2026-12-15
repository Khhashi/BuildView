# Clash cases with known answers

Small IFC files where we know which objects clash and by how much. The objects are plain boxes, so each answer can be worked out by hand.

`structure.ifc` holds one wall: x 0–4 m, y 0–0.2 m, z 0–3 m. Each `hvac-*.ifc` holds one duct:

| Case | Duct | Expected with 10 mm tolerance |
| --- | --- | --- |
| `crossing` | goes through the wall | clash, 200 mm overlap |
| `touching` | touches the wall's face | no clash |
| `within-tolerance` | overlaps the wall by 5 mm | no clash (a clash with 1 mm tolerance) |
| `inside` | lies fully inside the wall | clash, 100 mm overlap |
| `apart` | 1 m away | no clash |
| `millimetres` | same as `crossing`, but the file is in millimetres | clash, 200 mm overlap |

The answers are in `expected.json`. To make the files again after changing `make_cases.py`, run from `api/`:

```bash
python -m tests.cases.make_cases
```
