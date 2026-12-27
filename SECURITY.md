# Security Policy

## Report a security problem

Do not post details about a security problem in a public issue.

1. If available, use **Report a vulnerability** on the [Security page](https://github.com/Khhashi/BuildView/security).
2. If that option is not available, open an issue asking for a private way to contact the maintainer. Do not include sensitive details.

If you can, include the possible impact, steps to reproduce the problem and a suggested fix.

## How BuildView protects data

- **Access:** every project address needs a signed-in member with the right role. Others get 404.
- **Sign-in:** the API only accepts 15-minute tokens signed by the web app, for people with a verified email.
- **Uploads:** size, file type and content are checked. Requests that are too big are stopped while they arrive.
- **Open checks:** at most two checks without sign-in run at the same time.
- **Files:** model files are private. Links to them stop working after 5 minutes.
- **AI:** the assistant can only read the project it is asked about. A person must check its answers.
- **Browser:** other sites cannot show BuildView in a frame, and unused browser features are off.
- **Secrets:** kept in environment variables. Gitleaks looks for keys in the git history on every pull request.
- **Packages and code:** CI checks the web app's packages, CodeQL scans the code and Dependabot suggests updates.

See the [security review](docs/SECURITY-REVIEW.md) for what was found, fixed and is still open.

## Supported versions

BuildView is still being developed. There is no production release or supported release branch yet.
