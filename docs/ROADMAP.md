# BuildView Roadmap

> **Status: Early development.** Ticked items are done in pull requests #82–#109 (waiting for review). The rest is planned. We will set dates after the first demo.

## Goal

Help construction teams view building models, find design conflicts and review changes before construction.

## Phase 1 – Project setup

- [x] Set up Next.js, TypeScript and Tailwind CSS.
- [x] Build the main app layout, project navigation and empty screens.
- [x] Set up code checks, tests and GitHub Actions.
- [x] Choose a licensed IFC sample and record its source.

**Done when:** The app runs locally and checks pass.

## Phase 2 – 3D model viewer

- [x] Add Three.js and That Open Engine.
- [x] Load and show an IFC model.
- [x] Let users rotate, zoom, select objects and view their details.
- [x] Add filters for floors and building systems.

**Done when:** A user can inspect a sample building model.

## Phase 3 – Model checks

- [x] Add FastAPI and IfcOpenShell.
- [x] Align model units and coordinates. *Units are read and boxes are in metres; the viewer lines models up; the clash check warns when systems are far apart or one seems to be in the wrong unit.*
- [x] Find possible clashes using clear, adjustable tolerances. *Box check, exact shape check, tolerance and clash list. The tolerance is used on the boxes. The exact check does not measure how deep objects overlap yet.*
- [x] Compare model versions and show added, removed and changed parts. *Changes are found from names, classes and bounding boxes. Property changes are not found yet.*
- [x] Check results against sample cases with known answers. *Clashes (#51, #52), comparisons and a bigger building with a known number of clashes.*

**Done when:** Results can be repeated and linked to model objects.

## Phase 4 – Team workspace

- [x] Add PostgreSQL (Neon), model storage (Cloudflare R2) and access rules for each project. *Members are viewers, editors or owners; sign-in with Microsoft or Google (Better Auth).*
- [x] Support model uploads and version history. *Versions per building system, with clash and change lists for the newest ones.*
- [x] Let teams create issues from findings and add priority, comments and status.
- [x] Link each finding to objects in the 3D viewer.

**Done when:** Team members can review and track findings over time.

## Phase 5 – AI assistant

- [x] Connect AI to checked analysis tools. *Five read-only tools for one project; Claude or Gemini (free tier).*
- [x] Explain findings using evidence from the model checks.
- [x] Draft reports that link to the affected objects. *AI summary on the findings report, with links to each finding.*
- [x] Require a qualified person to review engineering advice. *Every answer is marked as a draft for a qualified engineer.*
- [x] Test access rules, untrusted input and claims without evidence.

**Done when:** AI output links to checked model data and cannot change models on its own.

## Phase 6 – First release

- [x] Test the full process, from upload to report. *A browser test with database, API and sign-in runs on every pull request that changes the web app, the API or the test itself ([Testing](TESTING.md)).*
- [x] Check access rules, upload limits and separation between projects.
- [x] Test speed with realistic building models. *Up to 18 000 objects with a known answer ([Testing](TESTING.md#speed)).*
- [x] Launch a demo with licensed sample data. *At [buildview-ashy.vercel.app](https://buildview-ashy.vercel.app) with buildingSMART sample files (CC BY 4.0).*
- [x] Publish setup steps and known limits. *In [Getting started](DEVELOPMENT.md) and [Features](FEATURES.md#known-limits).*

**Done when:** A working demo is available and its limits are clear.

## Outside the first release

The first release will focus on IFC viewing and coordination. It will not approve engineering work, edit models on its own or connect to proprietary CAD tools.

## How we work

Track work in GitHub Issues, group it by phase and review changes through pull requests. Update this roadmap as work is done.

## Related documents

- [Architecture](ARCHITECTURE.md)
- [Testing](TESTING.md)
- [Deployment](DEPLOYMENT.md)
