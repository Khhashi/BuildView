# Demo data

Turns the Duplex Apartment IFC files into the files the demo needs, then uploads them to Cloudflare R2. See [model sources](../../docs/IMAGE-SOURCES.md) and the [deployment plan](../../docs/DEPLOYMENT.md).

## Prepare

```bash
cd tools/demo_data
pip install -r requirements.txt
python prepare.py --arch Duplex_A_20110907.ifc \
  --services Heating=Duplex_MEP_20110907.ifc Plumbing=Duplex_Plumbing_20121113.ifc \
  --out out/
```

This writes:

- `out/model.glb` – the building with Y up. Walls, floors, windows, doors and pipes are one mesh each. Every object in a clash is its own node, named by its IFC GlobalId.
- `out/clashes.json` – clash groups with a title, count, longest overlap in metres, floors, a point to zoom to and the IDs of the objects involved.

A clash is a pipe or duct whose bounding box overlaps a wall, floor, roof, beam or foundation by more than `--tolerance` metres (default 0.02) on every axis. Pipes that are copied between files are only counted once. With the Duplex files this gives 280 hits in 16 groups, and takes about 1.5 minutes.

## Upload

Run `python upload.py out/ --dry-run` to check that both output files exist and see their destination keys without R2 credentials. The uploader sends only `model.glb` and `clashes.json`.

Create a private R2 bucket in an EU location and an API token with access to that bucket only. Then:

```bash
export R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... R2_BUCKET=buildview-demo
python upload.py out/ --prefix demo/duplex
```

## Test

```bash
pytest
```
