# NEXFORM – Testing

**[README](../README.md)** | **[Architecture](ARCHITECTURE.md)** | **[Deployment](DEPLOYMENT.md)**

The following test strategy is planned. There is no application test suite yet.

## Test coverage

- **Vitest:** Frontend state, model filters and formatting.
- **Playwright:** Model navigation, object selection, issue workflows and responsive layouts.
- **pytest:** Geometry processing, IFC parsing, revision comparison and API authorization.
- **Geometry fixtures:** Known intersections, clearances, touching objects, units and coordinate transforms.

## Test data

Use synthetic or appropriately licensed models. Do not upload confidential project files or use production credentials in tests.

## Continuous integration

Once the application is initialized, GitHub Actions should run linting, type checks, automated tests, dependency checks and production builds on pull requests. Actual commands will be documented when the test suite exists.
