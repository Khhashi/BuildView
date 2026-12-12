# NEXFORM – Development Roadmap

> Status: Planning. This roadmap describes proposed work, not implemented features. Dates will be set after the initial technical validation.

## Goal

Help construction teams inspect building models, identify design conflicts and review changes before construction.

## Phase 1 – Project foundation

- [ ] Set up Next.js, TypeScript and Tailwind CSS.
- [ ] Build the application shell, project navigation and empty states.
- [ ] Set up linting, tests and GitHub Actions.
- [ ] Select a licensed IFC sample model and document its source.

**Exit criteria:** The application runs locally and CI passes.

## Phase 2 – BIM model viewer

- [ ] Integrate Three.js and That Open Engine.
- [ ] Load and display an IFC model.
- [ ] Add orbit, zoom, selection and object properties.
- [ ] Add floor and discipline filters.

**Exit criteria:** A user can inspect and navigate a sample building model.

## Phase 3 – Model analysis

- [ ] Set up FastAPI and IfcOpenShell.
- [ ] Normalize model coordinates and units.
- [ ] Implement broad-phase screening and precise clash checks with configurable tolerances.
- [ ] Compare model revisions and highlight added, removed and modified elements.
- [ ] Validate results against known sample cases.

**Exit criteria:** Clash and revision findings are reproducible and traceable to model objects.

## Phase 4 – Coordination workspace

- [ ] Add PostgreSQL, model storage and project-level authorization.
- [ ] Support model uploads and version history.
- [ ] Create issues from findings with priorities, comments and status.
- [ ] Link findings to objects in the 3D viewer.

**Exit criteria:** Project members can review and track findings across sessions.

## Phase 5 – AI assistant

- [ ] Connect the AI assistant to validated analysis tools.
- [ ] Explain clashes and revision findings using structured evidence.
- [ ] Draft coordination reports with references to affected objects.
- [ ] Require human review of engineering recommendations.
- [ ] Test tool permissions, untrusted input and unsupported claims.

**Exit criteria:** AI outputs can be traced to verified model data and do not silently alter models.

## Phase 6 – MVP release

- [ ] Test the complete upload-to-report workflow.
- [ ] Validate access controls, upload limits and project isolation.
- [ ] Evaluate viewer and analysis performance on representative models.
- [ ] Deploy a demo with licensed sample data.
- [ ] Publish setup instructions and known limitations.

**Exit criteria:** A working demo is available with documented limitations.

## Scope boundaries

The first release focuses on IFC inspection and coordination. Automated engineering approval, autonomous model editing and proprietary CAD integrations are outside the initial MVP.

## Workflow

Track implementation tasks in GitHub Issues, group them by phase using milestones, and review changes through pull requests. Update this roadmap as milestones are completed.

## References

- [Architecture](ARCHITECTURE.md)
- [Testing](TESTING.md)
- [Deployment](DEPLOYMENT.md)
