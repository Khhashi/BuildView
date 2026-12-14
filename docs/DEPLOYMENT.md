# BuildView Deployment

**[README](../README.md)** | **[Architecture](ARCHITECTURE.md)** | **[Testing](TESTING.md)**

BuildView does not have a live app yet.

## Planned services

- A Next.js website and a FastAPI service.
- Separate workers for large model checks.
- PostgreSQL and private file storage.
- Containers and automatic builds.

## Before launch

1. Set up sign-in and access rules for each project.
2. Store secrets in environment variables or a secret manager.
3. Check file upload rules, size limits and storage access.
4. Run database changes, tests and security checks.
5. Check health checks, backups, monitoring and rollback steps.
6. Review how the AI provider handles data before sending it any information.

We will add setup instructions and commands when the services are built.
