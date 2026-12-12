# Security Policy

## Reporting a vulnerability

Do not publish vulnerability details in a public issue.

1. Use **Report a vulnerability** on the [Security page](https://github.com/Khhashi/nexform/security), if available.
2. Otherwise, open an issue requesting a private contact channel without disclosing sensitive details.

Include the impact, reproduction steps and a proposed fix if available.

## Planned security controls

- Project-level authorization and isolated model storage.
- File size, format and parser validation for IFC uploads.
- Secrets stored in environment variables or a secret manager.
- Dependency scanning, secure HTTP headers and restricted service access.
- Explicit authorization before transmitting confidential model data to AI providers.
- Validated analysis tools, audit trails and human review for engineering decisions.

These controls are design requirements, not implemented guarantees.

## Supported versions

NEXFORM is under active development. There is no production release or supported release branch yet.
