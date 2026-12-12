# NEXFORM – Deployment

**[README](../README.md)** | **[Architecture](ARCHITECTURE.md)** | **[Testing](TESTING.md)**

NEXFORM does not have a deployed application yet.

## Planned infrastructure

- Next.js frontend and FastAPI backend.
- Separate geometry analysis workers for large IFC files.
- PostgreSQL and access-controlled object storage.
- Containerized services and automated builds.

## Before deployment

1. Configure authentication and project-level permissions.
2. Set secrets through environment variables or a secret manager.
3. Validate file uploads, resource limits and storage access.
4. Run migrations, automated tests and security checks.
5. Verify health checks, backups, monitoring and rollback procedures.
6. Review AI provider data handling before enabling external requests.

Environment-specific configuration and deployment commands will be documented when the infrastructure is implemented.
