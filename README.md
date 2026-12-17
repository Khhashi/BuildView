<img src="assets/buildview-logo.svg" width="72" alt="BuildView-logo" />

# BuildView

[![API checks](https://github.com/Khhashi/BuildView/actions/workflows/api.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/api.yml)
[![Web app checks](https://github.com/Khhashi/BuildView/actions/workflows/web.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/web.yml)
[![MIT License](https://img.shields.io/badge/License-MIT-64748B)](LICENSE)

A tool for construction teams: view 3D building models, find clashes between building systems and review changes before construction starts.

**[Live demo ↗](https://buildview-ashy.vercel.app)** | **[Features](docs/FEATURES.md)** | **[Getting started](docs/DEVELOPMENT.md)** | **[Roadmap](docs/ROADMAP.md)** | **[Architecture](docs/ARCHITECTURE.md)**

> [!NOTE]
> **Early development:** The 3D viewer, model checks and the team workspace work. The demo runs at **[buildview-ashy.vercel.app](https://buildview-ashy.vercel.app)** (web) and **[buildview-api.onrender.com](https://buildview-api.onrender.com/health)** (API). Sign-in, uploads and findings turn on there once the database and sign-in keys are added (R2 is optional: without it, models are kept in the database). The AI assistant turns on with a Gemini or Claude key.
> **Early development:** The 3D viewer, model checks and the team workspace work. AI is not built yet. See [known limits](docs/FEATURES.md#known-limits).

<table>
  <tr><th width="70%">Web</th><th width="30%">Mobile</th></tr>
  <tr>
    <td align="center"><a href="https://buildview-ashy.vercel.app"><img src="assets/screenshot-viewer.webp" alt="The BuildView 3D viewer on a large screen, with floor and system filters, a clash list and a roof slab clashing with the chimney" width="100%" /></a></td>
    <td align="center"><a href="https://buildview-ashy.vercel.app"><img src="assets/screenshot-mobile.webp" alt="The BuildView 3D viewer on a phone, showing the roof slab clashing with the chimney" width="220" /></a></td>
  </tr>
</table>

Click a screenshot to open the live demo.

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
## Why I built BuildView

On building projects, clashes between architecture, structure and HVAC are often found late, when they are expensive to fix. The tools that find them early are mostly heavy desktop software. I wanted to see how far an open, browser-based tool built on openBIM (IFC) could go, and to combine 3D on the web with real geometry checks in Python.

## Highlights

- View several IFC models in 3D at once, with floor and system filters and object details.
- Clash check between building systems and comparison of model versions.
- Team projects with roles, uploads per building system and findings with comments shown in 3D.
- Open IFC files from your own computer without uploading them.

**Technology:** Next.js 16, React 19, TypeScript · Three.js, That Open Engine · Python 3.12, FastAPI, IfcOpenShell · PostgreSQL · Vercel, Render

**AI:** Claude or Gemini with tool calls to the project's own data.
## Documentation

- [Features and known limits](docs/FEATURES.md)
- [Run BuildView locally](docs/DEVELOPMENT.md) · [API README](api/README.md)
- [Roadmap](docs/ROADMAP.md) · [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md)
- [Wiki](https://github.com/Khhashi/BuildView/wiki) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Image sources](docs/IMAGE-SOURCES.md)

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
[MIT License](LICENSE)
