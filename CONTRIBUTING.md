# Contributing to NEXFORM

Thank you for your interest in contributing.

## Getting started

Fork the repository, clone your fork and create a branch for your change:

```bash
git clone https://github.com/YOUR-USERNAME/nexform.git
cd nexform
git checkout -b feature/short-description
```

The application is not yet implemented. Local setup instructions will be added to the [README](README.md) when available.

## Workflow

1. Find or open an issue describing the proposed change.
2. Keep each pull request focused on one issue, preferably under 300 changed lines where practical.
3. Add relevant tests when application code is available.
4. Explain what changed and why, and update affected documentation.
5. Run applicable checks before requesting review.

## Code and commits

- Use English in code, comments, commits, issues and pull requests.
- Keep geometry analysis separate from AI interpretation and presentation.
- Prefer small, accessible components and reproducible tests.
- Never commit credentials or confidential building models.

Use short, descriptive commit messages, such as:

```text
Add IFC model inspection panel
Document clash detection strategy
```

Report bugs with reproduction steps and expected behavior. Report vulnerabilities privately according to the [security policy](SECURITY.md).
