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

## Comparison cases

`compare-v1.ifc` and `compare-v2.ifc` are two versions of a small model with one change of each kind. The answers are in `expected-compare.json`, and `test_compare_cases.py` checks them through `POST /models/compare`.

| Object | Change in version 2 | Expected |
| --- | --- | --- |
| Wall A | moved 1 m along x | changed: "Moved 1 m" |
| Wall B | 1 m longer | changed: "Moved 0.5 m" (its centre) and "Size changed from 5 × 0.2 × 3 m to 6 × 0.2 × 3 m" |
| Slab | renamed to "Roof slab" | changed: "Renamed from Slab" |
| Beam | new GlobalId, same place | matched by shape, unchanged |
| Column | none | unchanged |
| Door | removed | removed |
| Window | new | added |

To make the files again, run `python -m tests.cases.make_compare_cases` from `api/`.

## Bigger building for speed tests

`make_grid.py` makes a building of any size in memory (nothing is written), with a known number of clashes. See [Testing](../../../docs/TESTING.md#speed).
