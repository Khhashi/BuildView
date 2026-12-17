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

## When deploys happen

- **Database tables:** when `DATABASE_URL` is set, the API container runs `alembic upgrade head` before it starts (Render's free plan has no pre-deploy step). If that fails, the new version does not start and Render keeps the old one.
- **API (Render):** `render.yaml` sets `autoDeployTrigger: checksPass`, so Render deploys a commit on `main` only after every GitHub Actions check on it has passed (lint, types, tests, the Docker build). A failing check stops the deploy; Render keeps running the last good version. `/health` must answer before Render sends traffic to a new version.
- **Web (Vercel):** Vercel builds every push. Production follows `main`, and pull requests get preview links. Vercel's own build runs `next build`, so a commit that does not build is never published.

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
4. **Sign-in:** Better Auth in Next.js with Microsoft, Google and GitHub accounts. See [Sign-in](#sign-in).

## Sign-in

Sign-in uses [Better Auth](https://www.better-auth.com/) in the web app. It stays off until `BETTER_AUTH_SECRET`, `DATABASE_URL` and at least one provider are set; until then the app shows the sample projects and local files only.

1. Create the Neon database (free) and put its pooled connection string in `DATABASE_URL` on Vercel and on Render.
2. Make a secret with `openssl rand -base64 32` and save it as `BETTER_AUTH_SECRET` on Vercel.
3. Choose one or more sign-in methods on Vercel, for Production:
   - **Email and password:** set `RESEND_API_KEY` to a sending key and `AUTH_EMAIL_FROM` to an address on a verified Resend domain. Disable link tracking for verification emails. Users verify their email before signing in. Signing in with a correct password before verification sends a fresh link.
   - **GitHub:** create an [OAuth App](https://github.com/settings/applications/new) with the web app URL and the callback `https://<your domain>/api/auth/callback/github`. Save the client ID and secret in Vercel Production. Use the verified address on your GitHub account for project invitations.
   - **Microsoft or Google:** register the app with the provider. The redirect address is `https://<your domain>/api/auth/callback/microsoft` or `/google`. Save the client id and secret on Vercel.
4. Create the sign-in tables once, from your own computer: put the same values in `web/.env.local` and run `npm run auth:migrate` in `web/` (`-- --dry` prints the SQL first). Run it again after upgrading `better-auth`.
5. Redeploy on Vercel.

The browser gets a 15-minute token from `/api/auth/token` and sends it to the API. The token is signed with a key pair kept in the `jwks` table; the API checks it with the public keys at `/api/auth/jwks` and finds project members by the token's email address. The API never sees the sign-in secret.

The API only accepts email addresses the provider has verified, because members are found by email. Google always sends this. For Microsoft, open the app registration's **Token configuration** and add the optional claims `email`, `verified_primary_email` and `verified_secondary_email`; without them some work accounts are refused with a 401.

## Uploaded models

Uploaded IFC files go to the private R2 bucket. The browser downloads them with 5-minute signed links, so the bucket needs a CORS rule that allows `GET` from the web app's address (R2 > bucket > Settings > CORS policy):

```json
[{ "AllowedOrigins": ["https://buildview-ashy.vercel.app"], "AllowedMethods": ["GET"], "AllowedHeaders": ["*"], "MaxAgeSeconds": 3600 }]
```

For local work without R2, set `LOCAL_STORAGE_DIR` for the API; files are then kept in that folder and served by the API itself.

**Without R2 (free, no card):** when neither R2 nor `LOCAL_STORAGE_DIR` is set but `DATABASE_URL` is, uploaded models are kept in the `model_files` table in PostgreSQL. Links point back to the API (`RENDER_EXTERNAL_URL` on Render, or `PUBLIC_API_URL`) and are signed for 5 minutes. Neon's free plan has room for a few hundred MB of models; move to R2 for bigger projects by setting the R2 values (files already in the database are not moved).

## AI assistant

The assistant is off until the API has `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`.

- **Free:** make a key at [Google AI Studio](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY` on Render. On the free tier Google may use prompts and answers to improve its products, and the limits are low; model data from the project is sent with each question. Check Google's current terms for your country before using it with client projects.
- **Claude:** set `ANTHROPIC_API_KEY` (paid, per use). It is used instead of Gemini when both are set.

Each person can ask 20 questions an hour. The assistant only reads the project the person is a member of, through five read-only tools (findings, one finding, clashes, one object, changes between versions). Every fact in an answer must cite what the tools returned; other references are removed and sentences without a source are listed, and every answer says it is a draft for a qualified engineer to check.

## Environment variables

Keep secrets in Vercel's or Render's environment settings, or in GitHub secrets. Never commit them. [`.env.example`](../.env.example) lists the names without values. For local work, copy it to `web/.env.local` (Next.js reads it by itself) and to `api/.env` (start the API with `uvicorn buildview_api.main:app --reload --env-file .env`). Empty values count as not set. A feature that needs a missing setting stops with a message that names it.

| Name | Used by | Purpose |
|---|---|---|
| `ALLOWED_ORIGINS` | API | Web addresses that may call the API, separated by commas. Default `http://localhost:3000` |
| `DATABASE_URL` | API | Neon connection string (pooled) |
| `WEB_APP_URL` | API | Address of the web app. Sign-in tokens must come from it and are checked with its keys at `/api/auth/jwks` |
| `R2_ACCOUNT_ID` | API | Cloudflare account for R2 |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | API | R2 access keys, limited to the BuildView bucket |
| `R2_BUCKET` | API | Bucket name |
| `LOCAL_STORAGE_DIR` / `PUBLIC_API_URL` | API | Local work only: keep uploaded models in a folder when R2 is not set up, with signed links back to the API |
| `GEMINI_API_KEY` | API | Gemini key for the AI assistant (Google AI Studio has a free tier) |
| `ANTHROPIC_API_KEY` | API | Claude key for the AI assistant; used instead of Gemini when set |
| `AI_MODEL` | API | Optional model name; defaults to `gemini-flash-latest` or `claude-sonnet-5-5` |
| `NEXT_PUBLIC_API_URL` | Web | Address of the API |
| `DATABASE_URL` | Web | The same database, for the sign-in tables |
| `BETTER_AUTH_SECRET` | Web | Sign-in secret |
| `BETTER_AUTH_URL` | Web | Address of the app. Defaults to the Vercel production domain |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` / `MICROSOFT_TENANT_ID` | Web | Microsoft sign-in. Tenant defaults to `common` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Web | GitHub sign-in |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Web | Google sign-in |

## Before launch

1. Set up sign-in and access rules for each project.
2. Check upload rules: allowed file types, size limits and virus scanning.
3. Keep the R2 bucket private. Only share files through signed links that expire.
4. Run database migrations, tests and security checks in GitHub Actions before each deploy.
5. Add a health check endpoint and turn on Render health checks.
6. Turn on database backups and test a restore.
7. Make sure a failed deploy can be rolled back on Vercel and Render.
8. Review how the AI provider handles data before sending it any model information.
