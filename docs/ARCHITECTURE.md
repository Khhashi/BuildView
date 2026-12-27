# BuildView Architecture

**[README](../README.md)** | **[Testing](TESTING.md)** | **[Deployment](DEPLOYMENT.md)**

This is the design. The web app, the 3D viewer and the first API endpoints are built. The rest is planned.

## 1. Goal

BuildView aims to help construction teams find design conflicts before construction. The first goal is a 3D workspace where users can inspect IFC models, floors, building systems and individual objects.

## 2. Planned system

```mermaid
flowchart LR
    User[Project team] --> Web[Next.js workspace]
    Web --> Viewer[IFC viewer]
    Web --> API[FastAPI]
    API --> Geometry[IfcOpenShell checks]
    API --> DB[(PostgreSQL)]
    API --> Files[(Model storage)]
    API --> Agent[AI assistant]
    Agent --> Tools[Checked analysis tools]
    Tools --> Geometry
```

## 3. Planned parts

| Part | What it does |
| --- | --- |
| Web app | Shows models and lets teams review issues |
| Geometry engine | Reads IFC files, aligns units and coordinates, checks for clashes |
| API | Manages project access, model versions, analysis jobs and findings |
| AI assistant | Explains verified findings and drafts reports |
| Storage | Keeps model files, project details and issue history |

## 4. Design rules

- Use open IFC formats and keep model object IDs where possible.
- Use repeatable geometry checks with clear tolerances.
- First screen for possible clashes with simple bounds, then check them more closely.
- Link AI explanations to checked analysis results.
- Have qualified people review engineering decisions and changes.
- Keep project data separate. Treat uploaded models as untrusted files.

## 5. 3D viewer

The viewer uses That Open Engine (`@thatopen/components` and `@thatopen/fragments`) on top of Three.js. IFC files are turned into Fragments in the browser by web-ifc (WebAssembly).

- The viewer code is in `web/src/components/viewer/`. `engine.ts` holds the 3D logic and does not depend on React.
- The Fragments worker and the web-ifc WASM files are copied from `node_modules` to `web/public/vendor/` before every `dev` and `build` run, so they are served by BuildView and not by a CDN.
- Models from the same project are loaded with coordination turned on, so architecture, structure and services line up.

## 6. API

The API is in `api/` (FastAPI, IfcOpenShell). See the [API README](../api/README.md) for the endpoints.

- `ifc_reader.py` opens IFC files and sums them up: schema, units, floors, object counts.
- `clashes.py` finds objects from different building systems whose bounding boxes overlap by more than a tolerance. It uses a sweep along one axis so it does not compare every pair.
- `exact.py` checks the pairs from the box check with the real shapes: triangle against triangle (separating axis test), plus a test for an object fully inside another. Touching surfaces do not count.
- `compare.py` matches objects between two model versions (by GlobalId, or by class, name and place) and describes what changed.
- `models.py` holds the database tables (Alembic migrations in `api/migrations/`). `access.py` decides who may do what in a project: each member is a viewer, editor or owner, and people who are not members may do nothing.
- `storage.py` keeps model files behind a small `ModelStorage` interface: `R2Storage` for Cloudflare R2 (private bucket, signed links that expire) and `MemoryStorage` for tests. Another provider only needs a new class.
- `auth.py` checks the sign-in token the web app sends (Better Auth's jwt plugin, EdDSA, 15 minutes) with the web app's public keys. `projects.py` and `projects_router.py` hold projects, members and findings; every endpoint there needs a signed-in member, and outsiders get 404.
- Uploaded files go through `uploads.py`: only `.ifc`, at most 200 MB, read into a temporary folder and deleted afterwards. `body_limit.py` stops requests that are too big while they arrive, before sign-in is checked. `open_checks.py` lets at most two checks without sign-in run at a time.

## 7. Planned build order

1. Build the Next.js workspace and add a licensed IFC sample.
2. Add model viewing, navigation and filters for floors and building systems.
3. Add geometry checks and model version comparison.
4. Add issue tracking and data storage.
5. Add AI explanations and secure deployment.
