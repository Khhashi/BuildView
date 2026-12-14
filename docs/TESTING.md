# BuildView Testing

**[README](../README.md)** | **[Architecture](ARCHITECTURE.md)** | **[Deployment](DEPLOYMENT.md)**

This is a test plan. The app and test suite have not been built yet.

## Planned tests

- **Vitest:** Test frontend state, model filters and number formats.
- **Playwright:** Test model navigation, object selection, issue flows and mobile layouts.
- **pytest:** Test geometry checks, IFC reading, version comparison and API access rules.
- **Geometry samples:** Test known clashes, clearances, touching objects, units and coordinate changes.

## Test files

Use made-up models or models with a license that allows testing. Do not use private project files or production credentials.

## Continuous integration

When the app is ready, GitHub Actions should run code checks, type checks, tests, dependency checks and production builds on every pull request. We will add exact commands once the test suite exists.
