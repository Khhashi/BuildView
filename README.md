<img src="assets/buildview-logo.svg" width="72" alt="BuildView-logo" />

# BuildView

[![API checks](https://github.com/Khhashi/BuildView/actions/workflows/api.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/api.yml)
[![Web app checks](https://github.com/Khhashi/BuildView/actions/workflows/web.yml/badge.svg)](https://github.com/Khhashi/BuildView/actions/workflows/web.yml)
[![MIT License](https://img.shields.io/badge/License-MIT-64748B)](LICENSE)

A tool for construction teams: view 3D building models, find clashes between building systems and review changes before construction starts.

**[Live demo ↗](https://buildview-ashy.vercel.app)** | **[Features](docs/FEATURES.md)** | **[Getting started](docs/DEVELOPMENT.md)** | **[Roadmap](docs/ROADMAP.md)** | **[Architecture](docs/ARCHITECTURE.md)**

> [!NOTE]
> **Early development:** The 3D viewer, model checks and the team workspace work. AI is not built yet. See [known limits](docs/FEATURES.md#known-limits).

![The BuildView 3D viewer with floor and system filters, a clash list and a roof slab clashing with the chimney](assets/screenshot-viewer.webp)

## Why I built BuildView

On building projects, clashes between architecture, structure and HVAC are often found late, when they are expensive to fix. The tools that find them early are mostly heavy desktop software. I wanted to see how far an open, browser-based tool built on openBIM (IFC) could go, and to combine 3D on the web with real geometry checks in Python.

## Highlights

- View several IFC models in 3D at once, with floor and system filters and object details.
- Clash check between building systems and comparison of model versions.
- Team projects with roles, uploads per building system and findings with comments shown in 3D.
- Open IFC files from your own computer without uploading them.

**Technology:** Next.js 16, React 19, TypeScript · Three.js, That Open Engine · Python 3.12, FastAPI, IfcOpenShell · PostgreSQL · Vercel, Render

## Documentation

- [Features and known limits](docs/FEATURES.md)
- [Run BuildView locally](docs/DEVELOPMENT.md) · [API README](api/README.md)
- [Roadmap](docs/ROADMAP.md) · [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md)
- [Wiki](https://github.com/Khhashi/BuildView/wiki) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Image sources](docs/IMAGE-SOURCES.md)

[MIT License](LICENSE)
