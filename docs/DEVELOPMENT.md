# Run BuildView locally

**[README](../README.md)** | **[Testing](TESTING.md)** | **[Deployment](DEPLOYMENT.md)**

## Web app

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

## API

The API is a Python service in `api/`. See the [API README](../api/README.md).

## Everything, with sign-in

1. Start PostgreSQL 16 and make a database, e.g. `createdb buildview`.
2. API: copy `.env.example` to `api/.env`, set `DATABASE_URL`, `WEB_APP_URL=http://localhost:3000` and `LOCAL_STORAGE_DIR` (any empty folder, instead of R2). Run `alembic upgrade head`, then `uvicorn buildview_api.main:app --reload --env-file .env`.
3. Web: copy `.env.example` to `web/.env.local`, set `DATABASE_URL` (the same database), `BETTER_AUTH_SECRET` (`openssl rand -base64 32`) and the Google or Microsoft client id and secret (redirect address `http://localhost:3000/api/auth/callback/google` or `/microsoft`). Run `npm run auth:migrate`, then `npm run dev`.
4. Open http://localhost:3000, sign in, start a project under **Projects** and upload IFC files.

Setting up the hosted services is described in [Deployment](DEPLOYMENT.md).
