# Pixel2Public Studio

Run locally with Python 3.12 or 3.13. Install dependencies with `python -m pip install -r requirements.txt`, then run Launch.cmd or `python app.py --open`. Use a fresh account and a demo password. SQLite is the default. Earlier accountless campaigns remain in the database without an assigned owner and are hidden from signed-in users.

## Demo

1. Answer the onboarding questions, create an account and choose a board. Use Discover for a neighbourhood filter or opt into browser location for straight-line distances. Positions can be approximate.
2. Choose a campaign category, upload artwork and review the reference suggestion. Save a proof to open a 7, 14 or 30 day scenario. Reopen it from View forecast. CSV includes the daily assumptions and proof ID. Values are illustrative, not measured reach.
3. Use the profile circle for history and settings. AI reviews send a street preview, detail and geometry to OpenRouter only on request. The second server key is tried if the first is rejected with HTTP 401. Each client review link grants access to one proof and the ability to respond.
4. Community contains six supplied references. City and audience figures have not been verified. Connectors are concepts. Board submissions are moderated through Settings → Editor.

## Neon and Vercel

Create a new Neon project and database. In Connect select the pooled PostgreSQL connection string with TLS. Set DATABASE_URL to that string in Vercel's project environment. Use separate databases for preview and production. First startup creates the schema and three sample listings. No local SQLite contents are uploaded. The database role needs schema creation and migration rights.

Set EDITOR_PASSWORD to a long random value on Vercel. Use OPENROUTER_API_KEY_1 and optionally OPENROUTER_API_KEY_2 and OPENROUTER_MODEL. Keep ALLOW_SHARED_AI at 0 for editor-only server credentials. Other users can supply a tab key. Enabling shared reviews lets any registered user spend the project's API quota. Set provider spending limits before enabling. Never commit .env.

Use the repository root and Flask auto-detection. Remove old static build and output overrides. app.py exports app. Static assets are under public/static. templates holds server-side files. The deployment requires DATABASE_URL. Keep uploads below 4 MB total per request on default Vercel settings, including batches. Large files need external blob storage or higher platform limits. Check function bundle size and logs after deployment.

From the original local Git checkout, run Publish.ps1 in PowerShell. It clones the default branch, preserves the previous root index as legacy-index.html, copies tracked project files, commits and pushes without force. Configure environment variables before publishing. For a ZIP checkout without Git metadata, initialise a local Git repository and commit the release files first.

## Validation

Run `python -m unittest discover` and `node test_views.cjs`. Tests use temporary SQLite files. Before public launch verify registration, access isolation, uploads, review links and AI with real deployment credentials. Add rate limiting, verified email, password recovery and upload quotas before opening registration widely. This is a demo.

