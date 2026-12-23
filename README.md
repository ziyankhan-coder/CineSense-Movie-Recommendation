# CineSense

[![CineSense CI](https://github.com/ziyankhan-coder/CineSense-Movie-Recommendation/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ziyankhan-coder/CineSense-Movie-Recommendation/actions/workflows/ci.yml)

CineSense is a movie discovery app built by [Ziyan Khan](https://ziyankhan.vercel.app). Search **4,812 films** by title, mood, or genre, see why similar films were recommended, and save what you want to watch. The app uses **React, Django REST Framework, and scikit-learn**.

[Live demo](https://cine-sence-movie-recommendation.vercel.app/) · [Project walkthrough](https://cine-sence-movie-recommendation.vercel.app/engineering) · [API docs](https://cinesence-movierecommendation.onrender.com/api/v1/docs/) · [Model evaluation](docs/evaluation.md)

![CineSense with a widescreen Interstellar feature, instant search and film shelves](docs/screenshots/home-desktop.webp)

<details>
<summary>Mobile screenshot</summary>

<img src="docs/screenshots/home-mobile.webp" alt="Mobile CineSense with a swipeable film carousel, title search and film picker" width="390">

</details>

## Try it in one minute

1. Search for [Interstelar](https://cine-sence-movie-recommendation.vercel.app/discover?q=Interstelar) to see how title search handles a typo. Open [Interstellar](https://cine-sence-movie-recommendation.vercel.app/movie/157336), select **See similar films**, then **Why this match?** under *The Martian*. Compare their shared themes, ratings and combined runtime.
2. Save Interstellar to your watchlist, then open [My Library](https://cine-sence-movie-recommendation.vercel.app/library) to see the saved film. Use **Shuffle watchlist** to choose a film from your saves. Guest saves stay in your browser.
3. On the [homepage](https://cine-sence-movie-recommendation.vercel.app/), try **Pick for me**. Choose Comedy and a two-hour limit. Pick again to cycle through the matching spotlight films.
4. Try an [AI Concierge query](https://cine-sence-movie-recommendation.vercel.app/ai-concierge?q=Find+a+Hindi+comedy+released+after+2015) or build a [Cinema DNA taste profile](https://cine-sence-movie-recommendation.vercel.app/cinema-dna) to see how preferences affect the results.

All four flows work as a guest. The homepage includes 43 poster-backed films, plus details and model results for four featured titles. You can browse these while Render starts. Full search, account sync and Concierge need the API.

## How it works

| Layer | Implementation |
| --- | --- |
| Frontend | React and Vite power the responsive catalog, shareable search filters, movie pages, and guest library. |
| API and storage | Django REST Framework serves the versioned API. SQLite supports local development and PostgreSQL is configurable. Accounts support watchlists, collections, ratings, and reviews. |
| Recommendations | Sparse TF-IDF vectors weight synopsis, genres, keywords, and people. Cosine similarity finds related films. The taste ranker uses preferences and activity, and shows reasons for its suggestions. |
| AI Concierge | Gemini extracts intent and filters when configured. Django queries the catalog and returns matching films. The app can fall back to catalog search. |

[Architecture and implementation](docs/implementation.md) · [API notes](docs/api.md) · [OpenAPI schema](docs/openapi.yml)

## Recommendation benchmark

Held-out **MovieLens latest-small** evaluation across 393 viewers with a shared pool of 4,800 candidate films.

| Model | NDCG@10 | Index storage | Median retrieval |
| --- | ---: | ---: | ---: |
| CountVectorizer baseline | 0.00984 | 176.22 MiB | 0.30 ms |
| Weighted sparse TF-IDF | 0.02472 | 1.61 MiB | 1.54 ms |

The sparse index improved the ranking score and cut index storage by about **99%**, with higher warm retrieval time. These are offline measurements. The [evaluation report](docs/evaluation.md) explains the test split, limitations, and reproduction command.

## Run locally

Use Python **3.12+**, Node.js **22+**, and two terminals. SQLite and the bundled catalog support the guest demo without provider credentials.

```bash
git clone https://github.com/ziyankhan-coder/CineSense-Movie-Recommendation.git
cd CineSense-Movie-Recommendation
```

**Backend on Windows PowerShell**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

<details>
<summary>Backend on macOS or Linux</summary>

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

</details>

**Frontend in a second terminal from the repository root**

```bash
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Open [the local app](http://127.0.0.1:5173) or [local Swagger UI](http://127.0.0.1:8000/api/v1/docs/). Use `127.0.0.1` consistently so local session cookies work. [Configuration, tests, and deployment](docs/maintenance.md)

## Data and credits

The bundled catalog comes from the [TMDB 5000 Movie Dataset](https://www.kaggle.com/datasets/tmdb/tmdb-movie-metadata) and verified additions. Film data and artwork come from [TMDB](https://www.themoviedb.org/). CineSense uses the TMDB API but is not endorsed or certified by TMDB. The snapshot has limited recent releases and regional coverage. Live metadata and additional trailer coverage depend on TMDB configuration.
