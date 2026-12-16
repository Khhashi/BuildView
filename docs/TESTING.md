# BuildView Testing

**[README](../README.md)** | **[Architecture](ARCHITECTURE.md)** | **[Deployment](DEPLOYMENT.md)**

This is a test plan. Only the first unit tests exist so far.

## Run the tests

```bash
cd web
npm test
```

Put unit tests next to the code they test and name them `*.test.ts` or `*.test.tsx`. Example: `web/src/app/page.test.tsx`.

> [!NOTE]
> `npm ci` works with npm 10, but adding Vitest packages with `npm install` in npm 10.9 can fail with `Cannot read properties of null (reading 'edgesOut')`. Use npm 11 (`npx npm@11 install -D ...`) when you change test packages.

## Planned tests

- **Vitest and React Testing Library:** Test frontend state, model filters and number formats. Set up.
- **Playwright:** Test model navigation, object selection, issue flows and mobile layouts.
- **pytest:** Test geometry checks, IFC reading, version comparison and API access rules.
- **Geometry samples:** Test known clashes, clearances, touching objects, units and coordinate changes. The first cases are in [`api/tests/cases/`](../api/tests/cases/README.md) and run with `pytest`.

## Test files

Use made-up models or models with a license that allows testing. Do not use private project files or production credentials.

## Continuous integration

GitHub Actions runs [`.github/workflows/web.yml`](../.github/workflows/web.yml) on every pull request and every push to `main` that changes `web/`. It runs, in this order:

1. `npm ci`
2. `npm run check` – lint, type checks, format check and tests
3. `npm audit --omit=dev --audit-level=high` – fails on serious known security problems in the packages the app ships
4. `npm run build`

[`.github/workflows/api.yml`](../.github/workflows/api.yml) runs `ruff check`, `ruff format --check` and `pytest` for every change in `api/`.
