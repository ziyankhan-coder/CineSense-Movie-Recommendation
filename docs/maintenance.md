# CineSense maintenance

See the [README](../README.md) for local setup, the guest walkthrough, and the project overview.

## Environment settings

| Setting | Purpose |
| --- | --- |
| `DJANGO_DEBUG=true` | Enables loopback development. The provided backend example sets this. |
| `DJANGO_SECRET_KEY` | Set a unique key for stable local sessions and a secret of at least 50 characters for production. Use Django’s `get_random_secret_key()`. |
| `DJANGO_ALLOWED_HOSTS`, `DJANGO_CORS_ORIGINS`, `DJANGO_CSRF_TRUSTED_ORIGINS` | Exact host and origin allowlists. |
| `DATABASE_URL` | Optional PostgreSQL URL. SQLite defaults to `backend/db.sqlite3`. |
| `CACHE_URL` | Optional shared Redis cache for API data and throttling. Used in multiworker setups. |
| `TMDB_READ_TOKEN` | Optional backend-only TMDB read token for metadata, live trending and official trailers. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional backend-only Gemini credentials and model. Without them, Concierge uses catalog search. |
| `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` | Same public Google web client ID on both sides. Configure the Vite origin in Google’s OAuth client settings. |
| `VITE_API_BASE_URL` | Empty for Vite’s local proxy. Set an explicit HTTPS backend origin for split-origin deployments. |

Keep real values in local `.env` files or the destination's secret store. For the same machine, a randomly generated development key can be saved in `.env` to keep sessions valid between restarts.

## Checks

```bash
# backend, inside the activated environment
python manage.py test api
python manage.py makemigrations --check --dry-run
python manage.py spectacular --validate --fail-on-warn --file openapi.yml

# frontend, from a shell with the backend Python environment on PATH
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```

[GitHub Actions](../.github/workflows/ci.yml) runs migration checks, the Django API tests, OpenAPI validation, frontend lint and build, and the Playwright suite.

## Refresh the spotlight selection

The homepage serves local artwork and a small snapshot while the API starts. The film picker samples that selection or the current watchlist. The full catalog remains accessible through Discover.

Run `python frontend/scripts/export_spotlight.py` from the repository root with the backend Python environment active and local Django settings configured. Commit both generated files in `frontend/src/lib` after changing local artwork, featured titles, catalog fields or the ranking model.

- `spotlight.json` contains films with a bundled poster, sorted by catalog popularity. Only featured films with a local backdrop include full details.
- `related.json` contains the top ten matches from the same `neighbors()` function that powers the API. The film page replaces these results when the API responds. No personal information or provider credentials are exported.

## Deploy

The public demo uses Vercel for React and Render for Django. Deploy Django first, then check that `GET /api/v1/health/` returns `status: ok`. Vercel runs from the `frontend` directory, uses the build command in `frontend/vercel.json`, and publishes `dist`. Set `VITE_API_BASE_URL` to the Django HTTPS origin. Production builds retry the API health check while Render starts.

For a durable account deployment, configure PostgreSQL for user data and a shared Redis cache for multiworker caching and throttling. Set a unique Django signing key, disable debug mode, and configure exact allowed hosts and origins. Run `python manage.py collectstatic --noinput` where the host serves Django admin static assets.

Prefer a same-site API origin for the HTTP-only refresh cookie. For a split-origin HTTPS setup, use `COOKIE_SAMESITE=None`, configure exact CORS and CSRF origins, and verify sign-in in the target browsers. Set `DJANGO_TRUST_HTTPS_PROXY=true` only behind a trusted proxy that overwrites the forwarded scheme. Provider credentials belong in the host secret store.

## Release verification

Run CI and verify the frontend preview against a backend that serves `/api/v1/health/`. Use staging credentials to check Google sign-in, Gemini and TMDB integrations where configured. Confirm a production database backup before migrating.

## Upgrade an existing database

Copy the existing SQLite file to a backup outside the project, keep the original app stopped, and run `python manage.py migrate` with the V2 backend pointed at the original database. Migrations add V2 fields and tables to existing users, reviews and watchlists. Older saved IDs that cannot be verified remain visible as unavailable entries. Rotating the Django key invalidates previous sessions. Legacy Google-only accounts require separately verified recovery because old accounts have no trusted Google subject. A password-authenticated account continues to use its existing password.

For a PostgreSQL move, migrate SQLite first. Export a private fixture with:

```bash
python manage.py dumpdata --natural-foreign --natural-primary \
  --exclude contenttypes --exclude auth.permission --exclude admin.logentry \
  --exclude sessions --exclude token_blacklist --output /path/outside/repo/cinesense-private.json
```

Set `DATABASE_URL` to an empty PostgreSQL database in `.env`, run `python manage.py migrate`, then run `python manage.py loaddata /path/outside/repo/cinesense-private.json`. Verify account, watchlist and review counts before switching traffic. Keep the fixture private because it includes user data and password hashes.
