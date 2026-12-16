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
> **Early development:** The 3D viewer and the first model checks work. Team workspace, storage and AI are not built yet. Nothing is hosted yet.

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
| Team workspace: projects, uploads, findings, comments | Planned (phase 4) |
| AI explanations and report drafts | Planned (phase 5) |

The sample project uses a small house from buildingSMART (CC BY 4.0, see [image and model sources](docs/IMAGE-SOURCES.md)).

## Technology

**In use:** Next.js 16, React 19, TypeScript and Tailwind CSS 4 for the web app; Three.js and That Open Engine for 3D viewing; Python 3.12, FastAPI and IfcOpenShell for model checks; Vitest and pytest for tests; Docker and GitHub Actions for builds.

**Planned:** PostgreSQL (Neon) for data, Cloudflare R2 for model files, Claude API and MCP for AI tools, Vercel for the web app and Render for the API (`web/vercel.json` and `render.yaml` are ready).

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
