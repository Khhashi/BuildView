# Features and known limits

**[README](../README.md)** | **[Getting started](DEVELOPMENT.md)** | **[Roadmap](ROADMAP.md)**

## Features

| Feature | Status |
| --- | --- |
| View IFC models in 3D, several at once (for example architecture, structure and HVAC) | Works |
| Open IFC files from your own computer, without uploading them | Works |
| Camera views, object selection and object details (properties and quantities) | Works |
| Floor and building system filters | Works |
| Save the 3D view as a PNG image | Works |
| Section cut through the model (horizontal, front to back, side to side) | Works |
| Clash check between building systems with an adjustable tolerance (bounding boxes) | Works, in the API and as a list in the viewer |
| Compare two model versions: added, removed and changed objects | Works, in the API and as a list in the viewer |
| Exact geometry clash check | Works in the API (`exact=true`) |
| Sign-in with Microsoft or Google | Works (Better Auth), turned on by settings |
| Team projects with members and roles (viewer, editor, owner) | Works |
| Upload model versions per building system, with progress | Works |
| Clash and change lists for uploaded versions | Works |
| Findings from clashes and changes, with priority, status and comments, shown in 3D | Works |
| AI explanations and report drafts | Available with a Gemini or Claude API key |

The sample project uses a small house from buildingSMART (CC BY 4.0, see [image and model sources](IMAGE-SOURCES.md)).

## Technology

**In use:** Next.js 16, React 19, TypeScript and Tailwind CSS 4 for the web app; Three.js and That Open Engine for 3D viewing; Python 3.12, FastAPI and IfcOpenShell for model checks; Vitest and pytest for tests; Docker and GitHub Actions for builds.

**Also in use:** Better Auth for sign-in, PostgreSQL (Neon) with SQLAlchemy and Alembic for data, Cloudflare R2 for model files, Vercel for the web app and Render for the API.

**AI:** Gemini or Claude for answers and report drafts that cite project findings.

## Known limits

- **Model size:** uploads are limited to 200 MB, and the free Render plan has 512 MB of memory, so very large models may fail to check. Clash checks and comparisons run once per set of versions and are then kept, and the web app starts them right after an upload; the first check of a big model still takes a while. About 5 000 objects take around 10 seconds on 2 CPU cores, 18 000 objects about 40 seconds (see [Testing](TESTING.md#speed)).
- **Clash check:** the default check compares bounding boxes, so it can list objects that only come close. For team projects, tick **Check the real shapes** in the clash list (slower); built-in samples show the box check only.
- **Comparison:** only the newest change of one system is compared at a time (the latest version against the one before). Removed objects are shown from the previous version, which loads hidden and adds to the loading time.
- **Sign-in:** members are found by email, so people must sign in with an account whose email the provider has verified. Some Microsoft work accounts need extra settings (see [Deployment](DEPLOYMENT.md)).
- **Free hosting:** the API on Render's free plan sleeps after 15 minutes without traffic, so the first request after a pause can take about a minute. Vercel's Hobby plan is for non-commercial use.
- **AI drafts:** a qualified engineer should verify the explanations and report drafts before relying on them.
