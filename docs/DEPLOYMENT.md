# BuildView Deployment

**[README](../README.md)** | **[Architecture](ARCHITECTURE.md)** | **[Testing](TESTING.md)**

> [!WARNING]
> BuildView does not have a live app yet. The Vercel and Render set-up below is ready, but the services have not been created.

## Chosen services

| Part | Service | Why |
|---|---|---|
| Web app (Next.js) | [Vercel](https://vercel.com) (Hobby) | Made for Next.js. Deploys every push to `main` and gives each pull request its own preview link. Functions run in Frankfurt (`fra1`). |
| API (FastAPI + IfcOpenShell) | [Render](https://render.com) web service with Docker | IfcOpenShell needs system libraries, so a Docker image keeps builds the same everywhere. Heavy geometry work and large uploads do not fit short serverless functions. |
| Database | [Neon](https://neon.com) PostgreSQL | Standard PostgreSQL. The free plan scales to zero instead of expiring, and `pgvector` is available for AI search later. |
| Model files (IFC, GLB, JSON) | [Cloudflare R2](https://developers.cloudflare.com/r2/) | Building models are large and the 3D viewer downloads them often. R2 has no egress fees and uses the S3 API, so we can move later without rewriting code. |
| AI | Claude API | Explains findings using checked model data. |
| Builds and tests | GitHub Actions | Runs checks and tests before every deploy. |

All services run in an **EU region** (for example Frankfurt), because model files can contain customer data.

### Why Vercel for the web app and Render for the API?

- Vercel is made for Next.js: no build settings, and a preview link for every pull request.
- The API is about 330 MB with IfcOpenShell, close to Vercel's 500 MB limit for Python functions. Vercel functions only take small request bodies, so IFC files could not be uploaded to the API there. The clash and comparison checks also run longer than suits a short serverless function.
- The API can move later, once uploads go straight to R2 through signed links (#80) and checks run as background jobs.

### Costs on Vercel

The Hobby plan is free but **only for non-commercial, personal use**. That fits development and demos. Before customers use BuildView, move to the Pro plan. Check the current price first.

### Why not only Render?

- A free Render PostgreSQL database expires 30 days after it is created and is deleted after a short grace period.
- Free Render web services lose all uploaded files when they restart or redeploy, so model files must live in object storage.
- Free Render web services sleep after 15 minutes without traffic and take about a minute to wake up.

### Costs

Development can run on free plans. Before showing BuildView to anyone, move the **API service to a paid Render instance**. This removes the slow first load, and IfcOpenShell needs more memory for large models. Check the current prices before upgrading.

## Overview

```mermaid
flowchart LR
    User[Browser] --> Web[Next.js on Vercel]
    Web --> API[FastAPI on Render]
    API --> DB[(Neon PostgreSQL)]
    API --> R2[(Cloudflare R2)]
    User -- signed links --> R2
    API --> AI[Claude API]
    GH[GitHub Actions] -- checks --> Web
    GH -- deploy after tests --> API
```

The browser downloads model files straight from R2 using short-lived signed links. The API never streams large files itself.

## Render Blueprint

[`render.yaml`](../render.yaml) describes the API, so Render can create it in one step (New > Blueprint):

| Service | Built from | Health check |
| --- | --- | --- |
| `buildview-api` | `api/Dockerfile` | `/health` |

- It runs in **Frankfurt**.
- It deploys from `main` **only after the GitHub Actions checks pass** (`autoDeployTrigger: checksPass`).
- It only rebuilds when `api/` changes (`buildFilter`).
- Settings with secrets or addresses use `sync: false`. Render asks for their values when it creates the services:
  - `ALLOWED_ORIGINS`: the web app's address on Vercel, e.g. `https://buildview.vercel.app`. Vercel's preview links have their own addresses, so previews cannot call the API unless their address is added too.

## Vercel (web app)

1. In Vercel: **Add New > Project**, pick this repository and set **Root Directory** to `web`. Vercel finds Next.js by itself.
2. Under **Environment Variables**, add `NEXT_PUBLIC_API_URL` with the API's address on Render. It is built into the browser code, so redeploy after changing it.
3. `web/vercel.json` runs the server code in Frankfurt (`fra1`).
4. Every pull request gets its own preview link. Production deploys come from `main`. To wait for GitHub Actions first, turn on deployment checks for production in the project settings.

## Order of setup

We only add a service when a feature needs it.

1. **Sprint 1:** GitHub Actions only. Nothing is hosted.
2. **Demo:** Next.js on Vercel. The sample model (GLB) and its clash results (JSON) are prepared ahead of time and stored in R2. No database.
3. **Team workspace:** FastAPI on Render and Neon PostgreSQL, for uploads, status, owners and comments.
4. **Sign-in:** Auth.js in Next.js, added when people other than the team use the app.

## Environment variables

Keep secrets in Vercel's or Render's environment settings, or in GitHub secrets. Never commit them. [`.env.example`](../.env.example) lists the names without values. For local work, copy it to `web/.env.local` (Next.js reads it by itself) and to `api/.env` (start the API with `uvicorn buildview_api.main:app --reload --env-file .env`). Empty values count as not set. A feature that needs a missing setting stops with a message that names it.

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
7. Make sure a failed deploy can be rolled back on Vercel and Render.
8. Review how the AI provider handles data before sending it any model information.
