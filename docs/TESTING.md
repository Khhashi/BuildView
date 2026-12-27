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
- **Full process:** `web/e2e-full/flow.spec.ts` runs on GitHub Actions (`.github/workflows/full-flow.yml`) with PostgreSQL, the API with local file storage and the web app with sign-in. A browser starts a project, uploads the architecture and structure samples, opens the 3D model, saves a clash as a finding, sets it in progress, comments, and checks the report, the CSV and the link back to 3D. The test signs in with `web/scripts/test-session.mts`, which only exists for tests. To run it locally, start both apps as in the README, then `FULL_FLOW_COOKIE="$(node scripts/test-session.mts you@example.com | tail -1)" npm run e2e:full` in `web/`.
- **pytest:** Test geometry checks, IFC reading, version comparison and API access rules.
- **Security:** `api/tests/test_project_separation.py` checks that members of one project get 404 for every read and change in another (also for findings with the same number, signed file links pointed at another file, and odd slugs), and that missing and forbidden projects answer the same. `api/tests/test_auth.py` checks sign-in tokens (expired, wrong audience or issuer, unsigned, unverified email). `api/tests/test_untrusted_models.py` sends broken and hostile files (random bytes, zip, cut-off, deeply nested, UTF-16, HTML, very long names, odd file names) and checks they are refused cleanly or read as plain data, and that the size limit stops reading early. `api/tests/test_limits.py` checks the limits that hold before sign-in: request size and how many open checks may run at once.
- **Geometry samples:** Test known clashes, clearances, touching objects, units and coordinate changes. The first cases are in [`api/tests/cases/`](../api/tests/cases/README.md) and run with `pytest`.

## Accessibility

`web/e2e/accessibility.spec.ts` runs [axe-core](https://github.com/dequelabs/axe-core) with the WCAG 2.1 A and AA rules on the home, projects, project, open files, sign-in and 3D model pages (the WebGL canvas itself is left out). The full-process test runs the same check on a team project, the viewer with the findings panel open, and the report. A failing check lists each problem, e.g. `label: Form elements must have labels (1)`. These checks do not replace trying the pages with a keyboard and a screen reader.

## Code review

[CodeRabbit](https://www.coderabbit.ai/) reviews pull requests once its GitHub app is installed on the repository (free for public repositories). Its settings and the review rules for each part of the code are in [`.coderabbit.yaml`](../.coderabbit.yaml). While the repository has fewer than 10 stars, a review may need to be started by commenting `@coderabbitai review` on the pull request.

## Security scans and updates

- **CodeQL** (`.github/workflows/codeql.yml`) scans the TypeScript, Python and workflow files on every pull request, on `main` and every Monday. Findings appear in the pull request and under **Security > Code scanning**; on public repositories GitHub's Copilot Autofix suggests fixes for free.
- **Gitleaks** (`.github/workflows/secrets.yml`) looks for leaked keys in the whole git history on every pull request and on `main`.
- **Dependabot** (`.github/dependabot.yml`) opens pull requests for package updates every Monday (npm and pip, small updates grouped) and once a month for the Docker image and GitHub Actions. Security fixes come straight away. Package and Docker updates run the tests for the folder they change (`web/` or `api/`). GitHub Actions updates only run the workflows whose files they change, so for those check which jobs actually ran before merging; a green CodeQL scan alone does not mean the app was tested. Ask CodeRabbit to review each one (`@coderabbitai review`).

## BCF export

`api/tests/test_bcf.py` checks the content of exported BCF files. The files were also checked once against the official BCF 2.1 XML schemas from [buildingSMART/BCF-XML](https://github.com/buildingSMART/BCF-XML/tree/release_2_1/Schemas) (`markup.xsd`, `visinfo.xsd`, `project.xsd`, `version.xsd`); do that again with `lxml` after changing `bcf.py`.

## Speed

`api/tests/test_speed.py` checks a made-up building of about 860 objects with 288 known clashes on every run, and that the clash search does not compare every pair. For bigger models, run `python -m scripts.benchmark --bays 24 --floors 10` from `api/`. The building ([`make_grid.py`](../api/tests/cases/make_grid.py)) has beams, ducts and walls on a 6 m grid, so the right number of clashes is known.

Measured on 2 CPU cores (December 2026):

| Step (seconds) | 4 896 objects, 3.9 MB | 18 000 objects, 14.5 MB |
|---|---|---|
| Open the 3 files | 0.17 | 1.00 |
| Bounding boxes | 7.3 | 28.6 |
| Box clash check | 0.25 | 3.2 |
| Exact check of 200 clashes | 0.59 | 0.68 |
| Read objects for comparison (one file) | 1.9 | 9.7 |
| Compare a version with itself | 0.01 | 0.06 |
| Clashes found / expected | 1 632 / 1 632 | 6 000 / 6 000 |
| Peak memory | 154 MB | 322 MB |

Reading the geometry for bounding boxes takes most of the time and grows in step with the number of objects; the clash search itself stays small. On Render's free plan (a fraction of one CPU, 512 MB) the bigger model would take minutes and come close to the memory limit, so a paid plan or a job queue is needed for models of that size.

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
