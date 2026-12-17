# Try Zeek web UI

The frontend uses Svelte 5 and Vite. It talks to the Flask API in `../app.py`.

## Work locally

Use Node 22.7 or later (CI uses Node 24):

```sh
npm ci
npm start
```

The Vite dev server listens on port 3000. Set `VITE_TRY_BRO_API_HOST` to point it
at a separate API server, or use `make dev` for the project's default local
backend address.

```sh
npm test
npm run build
```

The build goes into `build/`, with assets in `build/static/`, matching the
manager Dockerfile's copy steps. The browser suite in `../tests/e2e/` drives
the app with a mocked API; run it from that directory with `npx playwright test`.

See [MIGRATION.md](MIGRATION.md) for the migration status and behavior contract.
