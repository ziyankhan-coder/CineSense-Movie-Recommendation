# CineSense frontend

React and Vite provide the cinema discovery interface. Launch Django on port 8000 and run this workspace with:

```bash
npm ci
npm run dev -- --host 127.0.0.1
```

Vite proxies `/api` during development. For another API origin or Google sign-in, copy `.env.example` to `.env` and fill the applicable public values.

Run `npm run lint`, `npm run build`, or `npm run test:e2e` from this directory. The browser suite starts its own Django instance and uses a temporary database. Keep the backend Python virtual environment active so Playwright can start Django.

See the [project README](../README.md) for full setup, migration steps, integration settings and evaluation.
