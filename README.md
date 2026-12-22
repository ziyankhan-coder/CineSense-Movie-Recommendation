# CineSense 2.0

CineSense is a full-stack movie discovery app for finding films by title, mood, and taste. It combines a React and Vite interface with a Django REST API and explainable TF-IDF recommendations across 4,812 films.

## Try the guest demo

1. Open **Discover** and search for a film or filter by mood, genre, and language.
2. Open **Interstellar** for its synopsis, credits, and recommendation reasons. Select **Play trailer** to open the official trailer.
3. Save a film to your watchlist, build a **Cinema DNA** profile, or ask the Concierge for a Hindi comedy released after 2015.

The guest flow uses the bundled catalog and browser storage. Account sign-in adds synced watchlists, ratings, reviews, and collections. For the architecture, API and measured recommendation performance, see the app’s [Engineering page](https://cine-sence-movie-recommendation.vercel.app/engineering) and the [evaluation report](docs/evaluation.md).

## Homepage previews

![CineSense homepage on desktop](docs/screenshots/home-desktop.webp)

![CineSense homepage on mobile](docs/screenshots/home-mobile.webp)

## Run locally in VS Code

Use Python 3.12+, Node.js 22+ and two VS Code terminals. The demo works with SQLite and the included TMDB catalog. Provider credentials enable optional live integrations.

**Terminal 1 · Django**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

Windows PowerShell equivalents are `py -3.12 -m venv .venv`, `.\.venv\Scripts\Activate.ps1` and `Copy-Item .env.example .env`. You can run `.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000` directly if the shell restricts activation scripts.

**Terminal 2 · React**

```bash
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open [CineSense](http://127.0.0.1:5173), [API health](http://127.0.0.1:8000/api/v1/health/) or [Swagger UI](http://127.0.0.1:8000/api/v1/docs/). Use the same hostname consistently so the local session cookies work. Vite proxies `/api` to port 8000 by default.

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

## What to try

1. Search for `Interstelar`, apply filters, share the URL, and open **Interstellar**. Check the metadata, official trailer and similar-film explanations.
2. Add a favorite and a watchlist item as a guest. Open **My Library** and refresh to check local persistence.
3. Open **Cinema DNA**, choose genres, languages and favorite films, and save a guest taste profile. See which preferences contributed to the results.
4. Ask the Concierge for a Hindi comedy released after 2015, compare `"Interstellar" and "Inception"`, and ask for a film like Interstellar under two hours.
5. Register, sign in, rate a film, create a collection, add from a detail page, and refresh the library. Check removal, history, account sign-out and spoiler display.
6. Use keyboard search with Ctrl/Cmd + K, close dialogs with Escape, and check navigation and card actions on a narrow viewport.

## Data and architecture

```mermaid
flowchart LR
  UI["React and Vite"] --> API["Django REST API"]
  API --> UserData["SQLite or PostgreSQL"]
  API --> Catalog["TMDB snapshot and cache"]
  API --> Intent["Gemini intent extraction"]
  Catalog --> Rank["Sparse ranking"]
  Intent --> Rank
  UserData --> Rank
```

- **Catalog** uses TMDB movie IDs for movies, activity, collections and recommendations. A local dataset supports discovery and inference. Live TMDB enriches details and title search when configured. The homepage labels the snapshot as popular when live trending is unavailable.
- **Retrieval** applies TF-IDF separately to synopsis, genres, keywords, and people, then joins the weighted normalized components. Cosine similarity is the angle-based relevance between sparse vectors. The personal ranker combines similarity, preferred genres, languages, themes, runtime and a genre-based pace proxy, and caps repeated lead genres in the list.
- **Grounding** validates model-produced filters and title strings, looks up catalog records, ranks them, then builds the response from verified data. Gemini receives the current query and up to three prior search messages. Opted-in personalization is applied by the backend with account preferences and activity.
- **Persistence** uses the existing Django user, profile, watchlist and review tables. The new migration adds Google subject and preferences to the profile, spoiler flags and a rating constraint to reviews, and tables for activity, collection membership and referenced live film records.
- **Sessions** use short-lived JWT access tokens in memory and rotating HTTP-only refresh cookies. Google sign-in checks the provider token and binds a user to the verified subject. Password validation, user-scoped queries, explicit hosts and origins, rate limits and request timeouts apply.

See [implementation plan](docs/implementation.md), [API notes](docs/api.md), [OpenAPI schema](docs/openapi.yml) and [evaluation](docs/evaluation.md).

## Upgrade an existing database

Copy the existing SQLite file to a backup outside the project, keep the original app stopped, and run `python manage.py migrate` with the V2 backend pointed at the original database. Migrations add V2 fields and tables to existing users, reviews and watchlists. Older saved IDs that cannot be verified remain visible as unavailable entries. Rotating the Django key invalidates previous sessions. Legacy Google-only accounts require separately verified recovery because old accounts have no trusted Google subject. A password-authenticated account continues to use its existing password.

For a PostgreSQL move, migrate SQLite first. Export a private fixture with:

```bash
python manage.py dumpdata --natural-foreign --natural-primary \
  --exclude contenttypes --exclude auth.permission --exclude admin.logentry \
  --exclude sessions --exclude token_blacklist --output /path/outside/repo/cinesense-private.json
```

Set `DATABASE_URL` to an empty PostgreSQL database in `.env`, run `python manage.py migrate`, then run `python manage.py loaddata /path/outside/repo/cinesense-private.json`. Verify account, watchlist and review counts before switching traffic. Keep the fixture private because it includes user data and password hashes.

## Checks and later deployment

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

Swagger is generated from the versioned API. The draft CI workflow runs migration checks, backend tests, schema validation, lint, build and browser smoke tests.

For a later approved deployment, run the backend on HTTPS with explicit allowlists, a new signing key, PostgreSQL and shared Redis. Use `python manage.py collectstatic --noinput` where the host serves Django admin static files. Configure Vercel with `frontend` as the root, the build command from `frontend/vercel.json` and `dist` as output. A same-site backend proxy is preferable for the HTTP-only refresh cookie. With cross-site HTTPS, set `COOKIE_SAMESITE=None` and exact CORS/CSRF origins, then verify target browsers accept the cookie. Set `DJANGO_TRUST_HTTPS_PROXY=true` only behind a trusted proxy that overwrites the forwarded scheme. Review provider credentials and rotate any keys exposed by the original deployment before releasing V2.

## Data attribution and limits

The local catalog derives from the [TMDB 5000 Movie Dataset](https://www.kaggle.com/datasets/tmdb/tmdb-movie-metadata). Film data and artwork come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB. Trailer clips are embedded from their authorized YouTube listings. Typeface licenses are included in `frontend/public/fonts/`.

The 4,812-film snapshot has limited recent releases and incomplete coverage of non-English and regional cinema. It includes nine extra Hindi entries verified from their TMDB film pages for the local demo. Full artwork and trailer coverage depend on TMDB, and regional streaming availability is outside the product. Pace is inferred from genres. The MovieLens benchmark evaluates retrieval against historical ratings and does not measure a user's satisfaction. No viewing statistics are generated for an empty library.

## Release checks

Run CI and verify the frontend preview against a backend that serves `/api/v1/health/`. Use separate staging credentials to check live Google sign-in, Gemini and TMDB where configured. Confirm the production database backup before applying migrations.

The Vercel production build checks `/api/v1/health/` on the backend configured in `VITE_API_BASE_URL`. It retries while Render starts and reports a build error if the API remains unavailable. Preview builds can run while the backend is being prepared. Deploy Django first, verify its health endpoint, then deploy the latest `main` frontend.
