# BuildView API

FastAPI service that reads IFC models and runs model checks. See the [architecture](../docs/ARCHITECTURE.md).

## Run locally

You need Python 3.12 or newer.

```bash
cd api
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
uvicorn buildview_api.main:app --reload
```

Open http://localhost:8000/docs to see and try the endpoints.

Settings come from environment variables (see [`.env.example`](../.env.example)). To use a file, copy `.env.example` to `api/.env` and add `--env-file .env` to the `uvicorn` command.

## Endpoints

| Method and path | What it does |
| --- | --- |
| `GET /` | Name and version of the service. |
| `GET /health` | Says whether the service runs and can reach the database and file storage: each check is `ok`, `unreachable` or `not_configured`. Answers 503 if a configured service cannot be reached. Render and Docker use it. |
| `GET /demo/files/{name}` | A signed link, valid for 5 minutes, to a prepared demo file in R2 (`model.glb` or `clashes.json`). Other names give 404. Answers 503 if R2 is not set up. |
| `POST /clashes/boxes` | Upload 2–5 `.ifc` files, one per building system (form field `files`, named after the system, e.g. `HVAC.ifc`), and optionally `tolerance_mm` (0–500, default 10). Returns pairs of objects from different systems whose bounding boxes overlap by more than the tolerance, largest overlap first. Add `exact=true` to also check the real shapes and keep only objects that cross or lie inside each other. |
| `POST /models/compare` | Upload two versions of one model (form fields `old` and `new`). Returns the objects that were added, removed or changed. Changes are described in words, e.g. "Moved 0.5 m", "Size changed from 4 × 0.2 × 3 m to 5 × 0.2 × 3 m" or "Renamed from Wall A". |
| `POST /models/summary` | Upload an `.ifc` file (form field `file`, at most 200 MB). Returns the schema, project name, length unit, floors with heights in metres, and object counts per IFC class. The file is deleted after it is read. |
| `GET /projects` · `POST /projects` | Your projects with your role. Make one with `name` (and optionally `slug`, `description`); you become its owner. 409 if the slug is taken. |
| `GET /projects/{slug}` | One project and your role. 404 if it does not exist or you are not a member. |
| `GET` · `PUT /projects/{slug}/members` · `DELETE /projects/{slug}/members/{email}` | List members. Owners add people or change roles (`email`, `role`: viewer, editor, owner) and remove them. A project always keeps one owner. |
| `GET` · `POST /projects/{slug}/findings` | List findings (newest first) or add one: `title`, `description`, `objects` (system, IFC GlobalId, class). |
| `POST /projects/{slug}/findings/from-clash` · `/from-change` | A finding for one clash from `/clashes/boxes`, or one change from `/models/compare` (`system`, `kind`, `item`). |
| `GET` · `PATCH` · `DELETE /projects/{slug}/findings/{number}` | One finding with its comments. Editors change `title`, `description`, `priority` (low, medium, high), `status` (open, in_progress, resolved, closed), `assignee` (a member's email, or null) and `due_date` (or null); only the fields sent change. The person who made it, or an owner, can delete it. |
| `POST /projects/{slug}/findings/{number}/comments` | Editors add a comment (`body`). |

| `POST /projects/{slug}/models` | Editors upload a new version of one building system's model: form fields `system` (e.g. `HVAC`) and `file` (`.ifc`, at most 200 MB). The file must open as IFC before it is stored. Versions count up per system. |
| `GET /projects/{slug}/models` | Every version, by system, newest first. |
| `GET /projects/{slug}/models/{system}/{version}/link` | A download link for one version that works for 5 minutes. |

| `GET /projects/{slug}/clashes` | Clashes between the newest versions of the project's systems (`tolerance_mm`, `exact` as for `/clashes/boxes`). Empty with fewer than two systems. |
| `GET /projects/{slug}/models/{system}/changes` | What changed in the system's newest version since the one before, with `from_version` and `to_version`. 404 with only one version. |

| `DELETE /projects/{slug}?confirm={slug}` | Owners delete the project with its members, findings, versions and stored model files. `confirm` must repeat the slug. |

| `GET /projects/{slug}/ai` | Whether the AI assistant is set up, and the review notice. |
| `POST /projects/{slug}/ai/ask` | Ask about the project (`question`, optional `finding`). The answer cites evidence ids; unsupported sentences are listed. 20 questions an hour per person. |
| `POST /projects/{slug}/ai/report` | A report summary draft for `findings` (up to 20 numbers) in `language`. Same checks; counts as one question. |
| `GET /projects/{slug}/findings.bcf` | The findings as a BCF 2.1 file (`status` can be repeated to keep only some). Each finding is a topic with comments and a viewpoint that selects its objects; ids stay the same between exports. |

Requests that are too big get 413: the file limits above plus 1 MB for the form, and 1 MB for everything else. `/clashes/boxes`, `/models/compare` and `/models/summary` need no sign-in, so at most two run at a time; others get 503 with `Retry-After`.

All `/projects` endpoints need `Authorization: Bearer <token>` from the web app's `/api/auth/token`, and answer 401 without it. Viewers may read; editors and owners may change findings.

Try it with a sample model:

```bash
curl -F "file=@../web/public/samples/building-hvac.ifc" http://localhost:8000/models/summary
```

## Database

The API uses PostgreSQL (Neon in production) through SQLAlchemy, and Alembic for migrations. Tables are defined in `buildview_api/models.py`. The app never creates tables by itself.

```bash
export DATABASE_URL=postgresql://user:password@localhost:5432/buildview
alembic upgrade head       # create or update the tables
alembic downgrade -1       # undo the last migration
```

After changing `models.py`, make a migration with `alembic revision --autogenerate -m "what changed"` and read the new file in `migrations/versions/` before committing it. A test fails if the models and migrations do not match.

The database tests need an empty PostgreSQL database in `TEST_DATABASE_URL`. Without it they are skipped. GitHub Actions starts PostgreSQL 16 for them.

## Docker

The `Dockerfile` builds a small image with IfcOpenShell that runs as a normal user (not root). Render uses it (#75).

```bash
cd api
docker build -t buildview-api .
docker run -p 8000:8000 buildview-api
```

The port can be changed with the `PORT` environment variable, which Render sets. GitHub Actions builds the image on every pull request, starts it and reads a sample model in it.

## Checks

| Command | What it does |
| --- | --- |
| `pytest` | Runs the tests. |
| `ruff check .` | Finds code problems. |
| `ruff format .` | Formats the code. Use `--check` to only check. |

GitHub Actions runs all three on every pull request that changes `api/`.
