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
- **Playwright:** Test model navigation, object selection, issue flows and mobile layouts. The first tests are in `web/e2e/` and run with `npm run e2e`. They start the app, open the sample projects in Chromium and check the viewer, the clash and change lists, and opening local files. To use a Chromium that is already installed, set `PW_CHROMIUM_PATH`.
- **pytest:** Test geometry checks, IFC reading, version comparison and API access rules.
- **Security:** `api/tests/test_project_separation.py` checks that members of one project get 404 for every read and change in another (also for findings with the same number, signed file links pointed at another file, and odd slugs), and that missing and forbidden projects answer the same. `api/tests/test_auth.py` checks sign-in tokens (expired, wrong audience or issuer, unsigned, unverified email). `api/tests/test_untrusted_models.py` sends broken and hostile files (random bytes, zip, cut-off, deeply nested, UTF-16, HTML, very long names, odd file names) and checks they are refused cleanly or read as plain data, and that the size limit stops reading early.
- **Geometry samples:** Test known clashes, clearances, touching objects, units and coordinate changes. The first cases are in [`api/tests/cases/`](../api/tests/cases/README.md) and run with `pytest`.

## Test files

Use made-up models or models with a license that allows testing. Do not use private project files or production credentials.

## Continuous integration

GitHub Actions runs [`.github/workflows/web.yml`](../.github/workflows/web.yml) on every pull request and every push to `main` that changes `web/`. It runs, in this order:

1. `npm ci`
2. `npm run check` – lint, type checks, format check and tests
3. `npm audit --omit=dev --audit-level=high` – fails on serious known security problems in the packages the app ships
4. `npm run build`

A second job runs the Playwright end-to-end tests in Chromium, with WebGL drawn in software, and uploads the report if a test fails.

[`.github/workflows/api.yml`](../.github/workflows/api.yml) runs `ruff check`, `ruff format --check` and `pytest` for every change in `api/`.
