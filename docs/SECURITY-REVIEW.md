# Security review

**[README](../README.md)** | **[Security policy](../SECURITY.md)** | **[Architecture](ARCHITECTURE.md)**

Reviewed on 27 December 2026 by reading the code, running tests and searching the git history. The live site was not attacked, and this is not an independent security test.

## Found and fixed

| Finding | What could happen | Fix |
| --- | --- | --- |
| Uploads were written to disk in full before the size limit and the sign-in check | Anyone could fill the server's disk with one huge request | Requests are counted while they arrive and stopped with 413 |
| `/models/summary`, `/models/compare` and `/clashes/boxes` are open to all and ran without a limit, blocking other requests | A few big models could stop the API for every team | At most two open checks run at a time, in worker threads. Others get 503 |
| The security policy listed finished protections as plans | Readers could not tell what is in place | The policy now describes what the code does |

The tests are in `api/tests/test_limits.py`.

## What was checked

| Topic | Result |
| --- | --- |
| Access control | Every project address checks membership and role. Changing a slug, number or file link gives 404 |
| SQL injection | Values are sent as parameters |
| Scripts in text (XSS) | React shows text as text. The CSV export stops formulas |
| Sign-in | Tokens must be signed by the web app, last 15 minutes and need a verified email |
| Prompt injection | The assistant only has read-only tools for one project. References it makes up are removed |
| Keys in git | No real keys found, only example values. Gitleaks now checks the whole history in CI |

## Still open

- The open checks have no limit per person, so one caller can keep both places busy. Team projects are not affected by that limit.
- The web app's Content Security Policy does not limit scripts, because the 3D viewer needs workers and WebAssembly.
- The limit of 20 AI questions an hour is kept in memory and starts again when the API restarts.
- Text inside a model can still influence what the AI writes. A person must check every draft.

## Sources

- [OWASP API Security Top 10](https://owasp.org/API-Security/)
- [PortSwigger Web Security Academy](https://portswigger.net/web-security): free labs for most of the attacks above
- [OWASP Juice Shop](https://owasp.org/www-project-juice-shop/): a practice shop you are allowed to attack
- [Gitleaks](https://github.com/gitleaks/gitleaks): looks for keys in the git history
- Agent Breaker by Lakera: a game about tricking AI apps
- Videos: "Vibe Coding Has a Security Problem" (Chris Raroque), "Broken Access Control" (Rana Khalil), "SQL Injection" (Computerphile), "XSS Explained" (PwnFunction), "Securing Systems" (Harvard CS50)

Only test your own projects.
