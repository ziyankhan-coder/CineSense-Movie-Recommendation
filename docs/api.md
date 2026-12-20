# CineSense REST API

Base URL for development is `http://127.0.0.1:8000/api/v1`. Swagger UI is at `/api/v1/docs/`, and OpenAPI is available at `/api/v1/schema/`.

| Route | Methods | Behavior |
| --- | --- | --- |
| `/health/`, `/home/` | GET | Health, integration configuration flags, featured films and editorial summaries |
| `/movies/`, `/movies/search/` | GET | `q`, `genre`, `language`, `actor`, `director`, `year_min`, `year_max`, `runtime_min`, `runtime_max`, `min_rating`, `sort`, `page`, `page_size` |
| `/movies/options/`, `/movies/trending/` | GET | Filter lists and a labeled live or catalog-based film shelf |
| `/movies/{movie_id}/`, `/movies/{movie_id}/similar/`, `/movies/{movie_id}/trailer/` | GET | Film metadata, similarity results and official trailer ID where available |
| `/movies/{movie_id}/reviews/` | GET, POST, DELETE | Public reviews. Sign in to manage your own. POST accepts `rating`, `comment` and `spoiler`. |
| `/editorial/`, `/editorial/{slug}/` | GET | Curated collection summaries and films |
| `/recommendations/mood/` | POST | At least one of `mood` or `q`. |
| `/recommendations/personalized/`, `/taste/preview/` | GET/POST, POST | Use account data or a temporary preference object. |
| `/ai/chat/` | POST | `message` up to 500 characters, optional bounded `history`, optional `personalize` |
| `/session/register/` | POST | Register a username, email and password. |
| `/session/csrf/` | GET | Returns the CSRF header value and sets the CSRF cookie. |
| `/session/login/`, `/session/google/` | POST | Password or Google credential. Returns an access JWT and an HTTP-only refresh cookie. |
| `/session/refresh/`, `/session/logout/` | POST | Rotate or revoke the refresh token. |
| `/users/me/`, `/users/me/preferences/` | GET, GET/PATCH/DELETE | Profile and own preferences |
| `/watchlist/`, `/watchlist/{movie_id}/` | GET/POST, DELETE | POST with a validated `movie_id`. Retries for the same ID return the same saved movie. |
| `/library/`, `/library/history/` | GET, DELETE | Library panels and browsing-history removal |
| `/library/activity/{movie_id}/` | PATCH | Set `favorite`, `watched`, `disliked`, or `explored`. |
| `/collections/`, `/collections/{collection_id}/` | GET/POST, GET/PATCH/DELETE | Account-owned collection management |
| `/collections/{collection_id}/movies/{movie_id}/` | PUT, DELETE | Add or remove a verified film. |

Use `Authorization: Bearer <access>` on account routes. Send `X-CSRFToken` from the session CSRF endpoint and include cookies for the sign-in, refresh and logout requests. Common errors include `400` for validation, `401` for credentials, `403` for CSRF, `404` for unavailable films or another user's collection, and `429` for rate limits.

Search returns `count`, `page`, `pages` and `results`. Film rows include `movie_id`, title, year, poster paths, provider provenance and an optional rating. Similarity `score` is cosine similarity for local neighbor results. Personal recommendation scores are ranking values. `reasons` are catalog or preference signals. The Concierge response includes `reply`, `movies` and `engine`. The fallback parser handles common English-language movie filters when Gemini is unavailable.

Legacy `/api/` adapters offer the original categories, title-based recommendations, trailer lookup, registration, JWT, chat and watchlist behavior with vetted catalog records.
