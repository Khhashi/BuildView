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

## Checks

| Command | What it does |
| --- | --- |
| `pytest` | Runs the tests. |
| `ruff check .` | Finds code problems. |
| `ruff format .` | Formats the code. Use `--check` to only check. |

GitHub Actions runs all three on every pull request that changes `api/`.
