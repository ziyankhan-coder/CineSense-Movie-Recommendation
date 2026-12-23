# Recommendation and performance evaluation

## Recommendation benchmark

The catalog contains 4,812 films from the TMDB 5000 snapshot and nine additional verified TMDB entries. The comparison ranks 4,800 film IDs that appear in both the original model and the new catalog. It uses MovieLens latest-small ratings linked by TMDB ID. MovieLens user records are used only in the benchmark and are excluded from the application and repository.

For each viewer, sort interactions chronologically. Use the latest film rated at least 4 stars in the first 80% as the seed and exclude all earlier rated films from the candidate list. A film rated at least 4 stars in the later 20% counts as relevant. Evaluate viewers with at least ten linked interactions and at least one relevant film. The metadata weights were selected on every third linked viewer encountered in the MovieLens file (196 eligible validation viewers). The table uses the other 393 eligible viewers.

| Model | Precision@10 | Recall@10 | NDCG@10 | Coverage | Genre diversity | Median | P95 | Index storage in memory |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| CountVectorizer baseline | .00585 | .00554 | .00984 | 37.08% | .57542 | .299 ms | .543 ms | 176.221 MiB |
| Weighted sparse TF-IDF | .01323 | .01882 | .02472 | 40.56% | .66127 | 1.543 ms | 1.803 ms | 1.609 MiB |

The V2 index reduces measured matrix storage by about 99.1% and improves all three held-out relevance metrics. The dense baseline still has lower warm retrieval latency because the pairwise scores already exist in memory. The benchmark excludes HTTP overhead, model import time, vectorizer object memory, provider latency and database access. Diversity is the mean pairwise Jaccard distance between genres in each recommendation list. Coverage counts unique recommended titles divided by the shared candidate set.

The absolute ranking scores are small in this full-catalog test. Later high ratings are an imperfect measure of relevance to a single earlier film. Unrated films may still be suitable recommendations, and the benchmark evaluates sparse content retrieval separately from the personalized application ranker.

The original matrix and source script are preserved. The benchmark aligns the original pickled film dictionary by row position because its original row labels have gaps from preprocessing.

### Reproduce

Download [MovieLens latest-small](https://grouplens.org/datasets/movielens/latest/) for local research and keep the ZIP outside the checkout. With the app's Python environment active, run from the repository root:

```bash
python backend/manage.py evaluate_recommendations /path/to/ml-latest-small.zip --output frontend/src/lib/metrics.json
```

Run the CLI with the same scikit-learn and NumPy versions for consistent timings. The reported run used Python 3.12, scikit-learn 1.8.0 and NumPy 2.3.5.

## Browser and UI checks

The Playwright suite covers guest discovery and persistence, fuzzy search and filters, Concierge, account registration and sign-in, collections, Cinema DNA, the trailer player dialog, server errors, and navigation without horizontal overflow at 320, 390, 768, 850, 1024 and 1440 pixels. The README screenshots show the refreshed interface in a local production build.

Median time from launching Django to receiving the first public catalog response across three local starts was 2.164 seconds for the original app and 1.408 seconds for V2. The probe compared V1's `/api/movies/` with V2's `/api/v1/movies/trending/` using the bundled catalog and disabled external providers.

Backend tests passed on SQLite and a local PostgreSQL instance. A separate migration probe populated the V1 schema with a fixture user, profile, watchlist entry and review, applied the V2 migration in place, and verified that the rows survived.

### Lighthouse 13.9 homepage baseline

These measurements predate the UI refresh. They used the local Vite production preview, the Django backend, the local catalog and no provider credentials. The mobile profile uses Lighthouse’s simulated network and CPU throttling.

| Profile | Performance | Accessibility | Largest Contentful Paint | Total Blocking Time | Cumulative Layout Shift |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile | 97/100 | 100/100 | 2.41 s | 112 ms | 0.002 |
| Desktop | 100/100 | 100/100 | 0.63 s | 0 ms | 0.001 |
