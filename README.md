<img src="assets/buildview-logo.svg" width="72" alt="BuildView-logo" />

# BuildView

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![IFC](https://img.shields.io/badge/IFC-openBIM-345B7E)
[![API checks](https://github.com/Khhashi/BuildView/actions/workflows/api.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/api.yml)
[![Web app checks](https://github.com/Khhashi/BuildView/actions/workflows/web.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/web.yml)
[![MIT License](https://img.shields.io/badge/License-MIT-64748B)](LICENSE)

BuildView is a tool for construction teams. It helps people view 3D building models, find design clashes and review changes before construction.

**[Wiki](https://github.com/Khhashi/BuildView/wiki)** | **[Roadmap](docs/ROADMAP.md)** | **[Architecture](docs/ARCHITECTURE.md)** | **[Testing](docs/TESTING.md)** | **[Deployment](docs/DEPLOYMENT.md)** | **[Contributing](CONTRIBUTING.md)**

> [!NOTE]
> **Early development:** The 3D viewer, model checks and the team workspace work. The demo runs at **[buildview-ashy.vercel.app](https://buildview-ashy.vercel.app)** (web) and **[buildview-api.onrender.com](https://buildview-api.onrender.com/health)** (API). Sign-in, uploads and findings turn on there once the database and sign-in keys are added (R2 is optional: without it, models are kept in the database). The AI assistant turns on with a Gemini or Claude key.

![The BuildView 3D viewer with floor and system filters, a clash list and a roof slab clashing with the chimney](assets/screenshot-viewer.webp)

## Features

| Feature | Status |
| --- | --- |
| View IFC models in 3D, several at once (for example architecture, structure and HVAC) | Works |
| Open IFC files from your own computer, without uploading them | Works |
| Camera views, object selection and object details (properties and quantities) | Works |
| Floor and building system filters | Works |
| Clash check between building systems with an adjustable tolerance (bounding boxes) | Works, in the API and as a list in the viewer |
| Compare two model versions: added, removed and changed objects | Works, in the API and as a list in the viewer |
| Exact geometry clash check | Works in the API (`exact=true`) |
| Sign-in with Microsoft or Google | Works (Better Auth), turned on by settings |
| Team projects with members and roles (viewer, editor, owner) | Works |
| Upload model versions per building system, with progress | Works |
| Clash and change lists for uploaded versions | Works |
| Findings from clashes and changes, with priority, status and comments, shown in 3D | Works |
| AI assistant that explains findings with links to the model data (Gemini free tier or Claude) | Works, turned on by a key |
| AI report drafts | Planned (phase 5) |

The sample project uses a small house from buildingSMART (CC BY 4.0, see [image and model sources](docs/IMAGE-SOURCES.md)).

## Technology

**In use:** Next.js 16, React 19, TypeScript and Tailwind CSS 4 for the web app; Three.js and That Open Engine for 3D viewing; Python 3.12, FastAPI and IfcOpenShell for model checks; Vitest and pytest for tests; Docker and GitHub Actions for builds.

**Also in use:** Better Auth for sign-in, PostgreSQL (Neon) with SQLAlchemy and Alembic for data, Cloudflare R2 for model files, Vercel for the web app and Render for the API.

**AI:** Claude or Gemini with tool calls to the project's own data.

## Run the web app locally

You need Node.js 20.19 or newer.

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run check` | Runs lint, type checks, the format check and tests. Run this before a pull request. |
| `npm test` | Runs the unit tests with Vitest. Use `npm run test:watch` while you work. |
| `npm run lint` | ESLint. Fails on any warning. |
| `npm run typecheck` | TypeScript in strict mode. |
| `npm run format` | Formats the code with Prettier and sorts Tailwind classes. |
| `npm run build` | Production build. |

## Run the API locally

The API is a Python service in `api/`. See the [API README](api/README.md).

## Run everything locally, with sign-in

1. Start PostgreSQL 16 and make a database, e.g. `createdb buildview`.
2. API: copy `.env.example` to `api/.env`, set `DATABASE_URL`, `WEB_APP_URL=http://localhost:3000` and `LOCAL_STORAGE_DIR` (any empty folder, instead of R2). Run `alembic upgrade head`, then `uvicorn buildview_api.main:app --reload --env-file .env`.
3. Web: copy `.env.example` to `web/.env.local`, set `DATABASE_URL` (the same database), `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and the Google or Microsoft client id and secret (redirect address `http://localhost:3000/api/auth/callback/google` or `/microsoft`). Run `npm run auth:migrate`, then `npm run dev`.
4. Open http://localhost:3000, sign in, start a project under **Projects** and upload IFC files.

Setting up the hosted services is described in [Deployment](docs/DEPLOYMENT.md).

## Known limits

- **Model size:** uploads are limited to 200 MB, and the free Render plan has 512 MB of memory, so very large models may fail to check. Clash checks and comparisons run while you wait; there is no queue yet. About 5 000 objects take around 10 seconds on 2 CPU cores, 18 000 objects about 40 seconds (see [Testing](docs/TESTING.md#speed)).
- **Clash check:** the default check compares bounding boxes, so it can list objects that only come close. For team projects, tick **Check the real shapes** in the clash list (slower); built-in samples show the box check only.
- **Comparison:** the 3D view shows the newest version of each system only, so removed objects are listed but cannot be shown.
- **Sign-in:** members are found by email, so people must sign in with an account whose email the provider has verified. Some Microsoft work accounts need extra settings (see Deployment).
- **Free hosting:** the API on Render's free plan sleeps after 15 minutes without traffic, so the first request after a pause can take about a minute. Vercel's Hobby plan is for non-commercial use.
- **AI:** answers are drafts. The assistant reads only the project's data, cites it, and lists anything it cannot back up, but it can still be wrong. AI report drafts are not built yet.

## Project documents

- **[Wiki](https://github.com/Khhashi/BuildView/wiki)** – overview and guides
- **[Roadmap](docs/ROADMAP.md)** – done and planned work, step by step
- **[Architecture](docs/ARCHITECTURE.md)** – system design
- **[Testing](docs/TESTING.md)** – how the code is tested
- **[Deployment](docs/DEPLOYMENT.md)** – hosting and deployment
- **[Contributing](CONTRIBUTING.md)** – how to contribute
- **[Code of conduct](CODE_OF_CONDUCT.md)** – how to treat each other
- **[Security](SECURITY.md)** – how to report security problems
- **[Changelog](CHANGELOG.md)** – project changes
- **[MIT License](LICENSE)** – license terms
- **[Image sources](docs/IMAGE-SOURCES.md)** – where images and models come from
