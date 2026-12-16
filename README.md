<img src="assets/buildview-logo.svg" width="72" alt="BuildView-logo" />

# BuildView

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![IFC](https://img.shields.io/badge/IFC-openBIM-345B7E)
[![API checks](https://github.com/Khhashi/BuildView/actions/workflows/api.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/api.yml)
[![Web app checks](https://github.com/Khhashi/BuildView/actions/workflows/web.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/web.yml)
[![MIT License](https://img.shields.io/badge/License-MIT-64748B)](LICENSE)

BuildView is a planned tool for construction teams. It aims to help people view 3D building models, find design clashes and review changes before construction.

**[Wiki](https://github.com/Khhashi/BuildView/wiki)** | **[Roadmap](docs/ROADMAP.md)** | **[Architecture](docs/ARCHITECTURE.md)** | **[Testing](docs/TESTING.md)** | **[Deployment](docs/DEPLOYMENT.md)** | **[Contributing](CONTRIBUTING.md)**

> [!WARNING]
> **Planning stage:** The app is not built yet. Features and plans may change.

## Planned features

- View and inspect IFC building models in 3D
- Find possible clashes between building systems
- Compare model versions and track issues
- Use AI to explain findings and draft reports

## Planned technology

Next.js, TypeScript and Tailwind CSS for the web app; Three.js and That Open Engine for 3D viewing; Python, FastAPI and IfcOpenShell for model checks; PostgreSQL for data; Claude API and MCP for AI tools; Docker and GitHub Actions for builds; Render, Neon PostgreSQL and Cloudflare R2 for hosting.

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
- **[Roadmap](docs/ROADMAP.md)** – planned work, step by step
- **[Architecture](docs/ARCHITECTURE.md)** – planned system design
- **[Testing](docs/TESTING.md)** – planned test approach
- **[Deployment](docs/DEPLOYMENT.md)** – planned deployment steps
- **[Contributing](CONTRIBUTING.md)** – how to contribute
- **[Code of conduct](CODE_OF_CONDUCT.md)** – how to treat each other
- **[Security](SECURITY.md)** – how to report security problems
- **[Changelog](CHANGELOG.md)** – project changes
- **[MIT License](LICENSE)** – license terms
- **[Image sources](docs/IMAGE-SOURCES.md)** – where images and models come from
