# BuildView Deployment

**[README](../README.md)** | **[Architecture](ARCHITECTURE.md)** | **[Testing](TESTING.md)**

> [!WARNING]
> BuildView does not have a live app yet. The Render Blueprint below is ready, but the services have not been created.

## Chosen services

| Part | Service | Why |
|---|---|---|
| Web app (Next.js) | [Render](https://render.com) web service | Deploys on every push to `main`. Same setup as our other projects. |
| API (FastAPI + IfcOpenShell) | Render web service with Docker | IfcOpenShell needs system libraries, so a Docker image keeps builds the same everywhere. |
| Database | [Neon](https://neon.com) PostgreSQL | Standard PostgreSQL. The free plan scales to zero instead of expiring, and `pgvector` is available for AI search later. |
| Model files (IFC, GLB, JSON) | [Cloudflare R2](https://developers.cloudflare.com/r2/) | Building models are large and the 3D viewer downloads them often. R2 has no egress fees and uses the S3 API, so we can move later without rewriting code. |
| AI | Claude API | Explains findings using checked model data. |
| Builds and tests | GitHub Actions | Runs checks and tests before every deploy. |

All services run in an **EU region** (for example Frankfurt), because model files can contain customer data.

### Why not only Render?

- A free Render PostgreSQL database expires 30 days after it is created and is deleted after a short grace period.
- Free Render web services lose all uploaded files when they restart or redeploy, so model files must live in object storage.
- Free Render web services sleep after 15 minutes without traffic and take about a minute to wake up.

### Costs

Development can run on free plans. Before showing BuildView to anyone, move the **API service to a paid Render instance**. This removes the slow first load, and IfcOpenShell needs more memory for large models. Check the current prices before upgrading.

## Overview

```mermaid
flowchart LR
    User[Browser] --> Web[Next.js on Render]
    Web --> API[FastAPI on Render]
    API --> DB[(Neon PostgreSQL)]
    API --> R2[(Cloudflare R2)]
    User -- signed links --> R2
    API --> AI[Claude API]
    GH[GitHub Actions] -- deploy after tests --> Web
    GH -- deploy after tests --> API
```

The browser downloads model files straight from R2 using short-lived signed links. The API never streams large files itself.

## Render Blueprint

[`render.yaml`](../render.yaml) describes both services, so Render can create them in one step (New > Blueprint):

| Service | Built from | Health check |
| --- | --- | --- |
| `buildview-api` | `api/Dockerfile` | `/health` |
| `buildview-web` | `web/` with `npm ci && npm run build`, started with `npm start` | `/` |

- Both run in **Frankfurt**.
- Both deploy from `main` **only after the GitHub Actions checks pass** (`autoDeployTrigger: checksPass`).
- Each only rebuilds when its own folder changes (`buildFilter`).
- Settings with secrets or addresses use `sync: false`. Render asks for their values when it creates the services:
  - `ALLOWED_ORIGINS` on the API: the web app's address
  - `NEXT_PUBLIC_API_URL` on the web app: the API's address. It is built into the browser code, so redeploy the web app after changing it.

## Order of setup

We only add a service when a feature needs it.

1. **Sprint 1:** GitHub Actions only. Nothing is hosted.
2. **Demo:** Next.js on Render. The sample model (GLB) and its clash results (JSON) are prepared ahead of time and stored in R2. No database.
3. **Team workspace:** FastAPI on Render and Neon PostgreSQL, for uploads, status, owners and comments.
4. **Sign-in:** Auth.js in Next.js, added when people other than the team use the app.

## Environment variables

Keep secrets in Render's environment settings or GitHub secrets. Never commit them. [`.env.example`](../.env.example) lists the names without values. For local work, copy it to `web/.env.local` (Next.js reads it by itself) and to `api/.env` (start the API with `uvicorn buildview_api.main:app --reload --env-file .env`). Empty values count as not set. A feature that needs a missing setting stops with a message that names it.

| Name | Used by | Purpose |
|---|---|---|
| `ALLOWED_ORIGINS` | API | Web addresses that may call the API, separated by commas. Default `http://localhost:3000` |
| `DATABASE_URL` | API | Neon connection string (pooled) |
| `R2_ACCOUNT_ID` | API | Cloudflare account for R2 |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | API | R2 access keys, limited to the BuildView bucket |
| `R2_BUCKET` | API | Bucket name |
| `ANTHROPIC_API_KEY` | API | Claude API key |
| `NEXT_PUBLIC_API_URL` | Web | Address of the API |
| `AUTH_SECRET` | Web | Sign-in secret, added with Auth.js |

## Before launch

1. Set up sign-in and access rules for each project.
2. Check upload rules: allowed file types, size limits and virus scanning.
3. Keep the R2 bucket private. Only share files through signed links that expire.
4. Run database migrations, tests and security checks in GitHub Actions before each deploy.
5. Add a health check endpoint and turn on Render health checks.
6. Turn on database backups and test a restore.
7. Make sure a failed deploy can be rolled back on Render.
8. Review how the AI provider handles data before sending it any model information.
