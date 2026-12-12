<p align="center">
  <img src="assets/nexform-logo.svg" alt="NEXFORM" width="540" />
</p>

<h3 align="center">Engineering the next dimension.</h3>

<p align="center">
  AI-assisted BIM coordination for the architecture, engineering and construction industry.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-under%20development-D97706" alt="Under development" />
  <img src="https://img.shields.io/badge/focus-openBIM-334155" alt="openBIM" />
</p>

> [!WARNING]
> **Under active development.** NEXFORM is an early-stage project and is not ready for production use. Planned features are not yet implemented. Engineering findings and AI-generated recommendations must be independently verified by qualified professionals.

## Overview

NEXFORM aims to simplify multidisciplinary building coordination by combining interactive 3D building models, deterministic geometry analysis and AI-assisted workflows.

The initial focus is the Norwegian construction industry, with an architecture designed around open standards and international interoperability.

## Planned capabilities

- **BIM workspace:** Import IFC models, navigate floors, inspect objects and toggle discipline visibility.
- **Clash detection:** Identify geometric conflicts between structural, architectural and technical systems.
- **Revision tracking:** Compare model versions and identify added, removed or modified elements.
- **Issue management:** Assign coordination issues, track resolution and preserve model references.
- **AI assistant:** Explain verified model findings, suggest follow-up actions and generate draft reports.
- **Reporting:** Summarize coordination findings and support project communication.

## Proposed technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js, TypeScript, Tailwind CSS, shadcn/ui |
| 3D visualization | Three.js, That Open Engine |
| BIM analysis | IfcOpenShell, Python |
| Backend | FastAPI |
| AI integration | Claude API, Model Context Protocol (MCP) |
| Data | PostgreSQL, object storage |
| Testing | Playwright, Vitest, pytest |
| Infrastructure | Docker, GitHub Actions |

## Architecture

```mermaid
flowchart LR
    UI[Next.js workspace] --> API[FastAPI]
    UI --> Viewer[IFC model viewer]
    API --> Engine[Geometry analysis]
    API --> DB[(PostgreSQL)]
    API --> Storage[(Model storage)]
    API --> Agent[AI assistant]
    Agent --> Tools[Validated analysis tools]
    Tools --> Engine
```

Geometry analysis will be performed by dedicated engineering software rather than a language model. AI will interpret structured findings and support human decision-making, not independently approve engineering designs.

## Roadmap

- [ ] Initialize the Next.js application and design system
- [ ] Integrate a licensed IFC sample model and interactive 3D viewer
- [ ] Implement model inspection and discipline filtering
- [ ] Build and validate geometric clash detection
- [ ] Implement revision comparison and issue management
- [ ] Connect AI-assisted analysis and reporting
- [ ] Add authentication, project isolation and secure storage
- [ ] Establish automated testing and deployment pipelines

## Development status

This repository currently contains project documentation and branding. Application code, installation instructions and deployment details will be added as the implementation progresses.

## Engineering and data safety

NEXFORM is intended as a decision-support tool, not a substitute for engineering judgment. Model uploads must be authorized, and confidential construction data must not be sent to external AI services without appropriate approval and safeguards.

---

<p align="center">NEXFORM · Built for the future of engineering.</p>
