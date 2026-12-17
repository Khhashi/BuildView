# Contributing to BuildView

Thanks for your interest in BuildView.

## Get started

Fork the repository, clone your fork and make a branch:

```bash
git clone https://github.com/YOUR-USERNAME/BuildView.git
cd BuildView
git checkout -b feature/short-description
```

See [Run BuildView locally](docs/DEVELOPMENT.md) for how to run the web app locally.

## Open a pull request

1. Find or create an issue for your change.
2. Keep each pull request focused on one issue, with about 150–200 lines of code. If an issue needs more, split it into smaller sub-issues first.
3. Add tests when app code is available.
4. Explain what you changed and why. Update any affected documents.
5. Run `npm run check` in `web/` before asking for review. Use `npm run format` to fix formatting.

## Code and commits

- Write code, comments, commit messages, issues and pull requests in English.
- Keep model analysis separate from AI explanations and the user interface.
- Build small, accessible parts that are easy to test.
- Never commit secrets or private building models.

Use short commit messages, for example:

```text
Add IFC model inspection panel
Document clash check plan
```

When reporting a bug, explain how to reproduce it and what you expected to happen. Report security problems privately using the [security policy](SECURITY.md).
