# NEXFORM – Architecture

**[README](../README.md)** | **[Testing](TESTING.md)** | **[Deployment](DEPLOYMENT.md)**

This document describes the proposed architecture. No application components have been implemented yet.

## 1. Context and goals

NEXFORM aims to help construction teams identify coordination issues before construction. The first milestone is an interactive IFC model workspace for inspecting disciplines, floors and individual objects.

## 2. System context

```mermaid
flowchart LR
    User[Project team] --> Web[Next.js workspace]
    Web --> Viewer[IFC viewer]
    Web --> API[FastAPI]
    API --> Geometry[IfcOpenShell analysis]
    API --> DB[(PostgreSQL)]
    API --> Files[(Model storage)]
    API --> Agent[AI assistant]
    Agent --> Tools[Validated analysis tools]
    Tools --> Geometry
```

## 3. Components

| Component | Responsibility |
| --- | --- |
| Web application | Model visualization, navigation and issue workflows |
| Geometry engine | IFC parsing, coordinate normalization and clash analysis |
| API | Project access, model versions, analysis jobs and findings |
| AI assistant | Explain structured findings and draft reports |
| Storage | Authorized model files, metadata and issue history |

## 4. Design decisions

- Prefer open IFC standards and preserve stable model identifiers.
- Use deterministic geometry checks for clash findings, with explicit tolerances.
- Separate bounding-box screening from precise intersection checks.
- Keep AI interpretation traceable to verified analysis results.
- Require human review before engineering decisions or changes.
- Isolate project data and treat uploaded models as untrusted input.

## 5. Implementation order

1. Next.js workspace and licensed IFC sample model.
2. Model inspection, navigation and discipline filters.
3. Geometry checks and revision comparison.
4. Issue management and persistent storage.
5. AI-assisted explanations, reporting and secure deployment.
