"""Sparse content retrieval and explainable preference-based ranking."""
from difflib import SequenceMatcher, get_close_matches
from functools import lru_cache
from threading import Lock

from .catalog import (MOODS, TMDB_GENRES, local_catalog, matches_filters, normalized,
                      popularity, provider_movie, title_index)
from .providers import tmdb

_index_lock = Lock()
FIELD_WEIGHTS = {"overview": 1.0, "genres": .30, "keywords": .40, "people": 1.05}
WEIGHTS = {
    "content": 0.44, "genre": 0.22, "language": 0.09, "theme": 0.12,
    "duration": 0.07, "pace": 0.06,
}


@lru_cache(maxsize=1)
def _build_index():
    import numpy as np
    from scipy.sparse import hstack
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.preprocessing import normalize

    rows = list(local_catalog().values())
    fields = {
        "overview": (lambda row: row["overview"] or "film", FIELD_WEIGHTS["overview"]),
        "genres": (lambda row: " ".join(normalized(g).replace(" ", "_") for g in row["genres"]), FIELD_WEIGHTS["genres"]),
        "keywords": (lambda row: " ".join(normalized(k).replace(" ", "_") for k in row["keywords"]), FIELD_WEIGHTS["keywords"]),
        "people": (lambda row: " ".join(normalized(p).replace(" ", "_") for p in row["directors"] + row["cast"][:4]), FIELD_WEIGHTS["people"]),
    }
    matrices = []
    overview_model = None
    for key, (prepare, weight) in fields.items():
        options = {"stop_words": "english", "ngram_range": (1, 2), "min_df": 2} if key == "overview" else {}
        vectorizer = TfidfVectorizer(dtype=np.float32, sublinear_tf=True, **options)
        matrix = vectorizer.fit_transform(prepare(row) for row in rows)
        matrices.append(matrix * weight)
        if key == "overview":
            overview_model, overview_matrix = vectorizer, matrix
    vectors = normalize(hstack(matrices, format="csr"))
    return rows, {row["movie_id"]: i for i, row in enumerate(rows)}, vectors, overview_model, overview_matrix


def index():
    with _index_lock:
        return _build_index()


def reasons_for(movie, reference):
    reasons = []
    if set(movie["directors"]) & set(reference["directors"]):
        reasons.append("Shares a director with " + reference["title"])
    common = sorted(set(movie["keywords"]) & set(reference["keywords"]))
    if common:
        reasons.append("Shared themes: " + ", ".join(common[:2]))
    if set(movie["cast"]) & set(reference["cast"]):
        reasons.append("Shares cast with " + reference["title"])
    genres = sorted(set(movie["genres"]) & set(reference["genres"]))
    if genres:
        reasons.append("Shared genres: " + ", ".join(genres[:2]))
    return reasons or ["Similar catalog synopsis"]


def neighbors(movie_id, count=10):
    rows, positions, vectors, _, _ = index()
    i = positions.get(movie_id)
    if i is None:
        return []
    scores = (vectors @ vectors[i].T).toarray().ravel()
    ranked = sorted((j for j, score in enumerate(scores) if j != i and score > 0),
                    key=lambda j: (-scores[j], rows[j]["movie_id"]))
    return [{**rows[j], "score": round(float(scores[j]), 4), "reasons": reasons_for(rows[j], rows[i])}
            for j in ranked[:count]]


def exact_title(query):
    name = normalized(query)
    if not name:
        return None
    identifiers = [movie_id for movie_id, names in title_index().items() if name in names]
    return max((local_catalog()[i] for i in identifiers), key=popularity, default=None)


def provider_filters(filters):
    values = {"include_adult": "false", "sort_by": "popularity.desc"}
    if "genre" in filters:
        values["with_genres"] = next((key for key, name in TMDB_GENRES.items() if name == filters["genre"]), "")
    if "year_min" in filters:
        values["primary_release_date.gte"] = f"{filters['year_min']}-01-01"
    if "year_max" in filters:
        values["primary_release_date.lte"] = f"{filters['year_max']}-12-31"
    for name, provider_key in (
        ("language", "with_original_language"), ("min_rating", "vote_average.gte"),
        ("runtime_min", "with_runtime.gte"), ("runtime_max", "with_runtime.lte"),
    ):
        if name in filters:
            values[provider_key] = filters[name]
    return values


def search(filters):
    query = normalized(filters.get("q", ""))
    sort = filters.get("sort", "relevance")
    local = local_catalog()
    titles = title_index() if query else {}
    candidates = {}
    close_names = set()
    if query and len(query) >= 4:
        close_names = set(get_close_matches(query, {n for names in titles.values() for n in names}, n=60, cutoff=.64))
    for key, row in local.items():
        if not matches_filters(row, filters):
            continue
        relevance = 0
        if query:
            relevance = max((3 if query == name else 2 if name.startswith(query)
                             else 1.5 if query in name else SequenceMatcher(None, query, name).ratio()
                             if name in close_names else 0) for name in titles[key])
            if relevance < .64:
                continue
        candidates[key] = (relevance, row)
    remote = []
    if not filters.get("local_only", False):
        if query and len(query) >= 3:
            remote = (tmdb("search/movie", query=filters["q"], include_adult="false") or {}).get("results", [])
        elif not query and not (filters.get("actor") or filters.get("director")) and len(candidates) < 12:
            criteria = provider_filters(filters)
            if len(criteria) > 2:
                remote = (tmdb("discover/movie", **criteria) or {}).get("results", [])
    needs_details = any(filters.get(key) is not None for key in ("runtime_min", "runtime_max", "actor", "director"))
    for item in remote[:12]:
        movie_id = item.get("id")
        if not movie_id or not item.get("title"):
            continue
        known = local.get(movie_id)
        if needs_details and not known:
            continue  # Remote list items omit per-film runtime and credits.
        row = provider_movie(item, known)
        if matches_filters(row, filters):
            candidates[movie_id] = (max(candidates.get(movie_id, (1,))[0],
                                        3 if normalized(row["title"]) == query else 1), row)

    def sort_key(candidate):
        relevance, row = candidate
        rating = row.get("rating") or 0
        votes = row.get("vote_count") or 0
        if sort == "rating":
            return (votes >= 20, rating, votes)
        if sort == "release":
            return (row.get("release_date") or "", votes)
        pop = popularity({**row, "vote_count": votes, "popularity": row.get("popularity", 0)})
        return (relevance, *pop) if sort == "relevance" else pop
    return [row for _, row in sorted(candidates.values(), key=sort_key, reverse=True)]


def content_search(query, filters=None, mood=None, seed=None, count=12):
    import numpy as np

    filters = filters or {}
    rows, positions, vectors, vectorizer, overview = index()
    if seed and seed["movie_id"] in positions:
        scores = (vectors @ vectors[positions[seed["movie_id"]]].T).toarray().ravel()
    else:
        scores = np.zeros(len(rows), dtype=np.float32)
    if query:
        text = vectorizer.transform([normalized(query)])
        scores += .65 * (overview @ text.T).toarray().ravel()
    mood_genre, *themes = MOODS.get(mood, ("",))
    query_text = normalized(query)
    candidates = []
    for i, row in enumerate(rows):
        if (seed and row["movie_id"] == seed["movie_id"]) or not matches_filters(row, filters):
            continue
        score = float(scores[i])
        title = normalized(row["title"])
        if query_text and (title == query_text or (len(title) >= 4 and f" {title} " in f" {query_text} ")):
            score += 1.0
        mood_match = mood_genre in row["genres"]
        themes_matched = set(themes) & set(row["keywords"])
        score += .22 * mood_match + .32 * len(themes_matched)
        if score < .065 and (query or mood or seed):
            continue
        reasons = reasons_for(row, seed) if seed else []
        if mood_match:
            reasons.append(f"{mood_genre} matches the mood")
        if themes_matched:
            reasons.append("Themes: " + ", ".join(sorted(themes_matched)))
        if filters.get("language"):
            reasons.append("Matches requested language")
        if filters.get("runtime_max"):
            reasons.append(f"Runs {row['runtime']} minutes")
        candidates.append((score, popularity(row), {**row, "reasons": reasons or ["Matches catalog search criteria"]}))
    return [row for _, _, row in sorted(candidates, key=lambda candidate: candidate[:2], reverse=True)[:count]]


def personalized(preferences, signals, count=18):
    import numpy as np

    rows, positions, vectors, _, _ = index()
    watched = set(signals["watched"])
    disliked = set(signals["disliked"])
    preferred_genres = set(preferences.get("genres", []))
    preferred_languages = set(preferences.get("languages", []))
    preferred_moods = preferences.get("moods", [])
    mood_genres = {MOODS[mood][0] for mood in preferred_moods if mood in MOODS}
    theme_words = {word for mood in preferred_moods if mood in MOODS for word in MOODS[mood][1:]}
    seeds = {i: .95 for i in preferences.get("favorites", [])}
    for key, weight in (("watchlist", .36), ("liked_ratings", .8), ("favorite", 1)):
        for movie_id in signals[key]:
            seeds[movie_id] = max(seeds.get(movie_id, 0), weight)
    valid = sorted(((positions[k], v) for k, v in seeds.items() if k in positions and k not in disliked),
                   key=lambda entry: entry[1], reverse=True)[:20]
    affinities = np.zeros(len(rows))
    references = np.full(len(rows), -1)
    for j, weight in valid:
        scores = (vectors @ vectors[j].T).toarray().ravel() * weight
        better = scores > affinities
        affinities[better] = scores[better]
        references[better] = j
    if not (valid or watched or disliked or preferred_genres or preferred_languages or preferred_moods
            or preferences.get("duration") or preferences.get("pace")):
        return "cold_start", sorted(rows, key=popularity, reverse=True)[:count]
    candidates = []
    for i, row in enumerate(rows):
        if row["movie_id"] in seeds or row["movie_id"] in watched or row["movie_id"] in disliked:
            continue
        genres = set(row["genres"])
        matched_genres = sorted(preferred_genres & genres)
        language_match = row["language"] in preferred_languages
        theme_match = bool(theme_words & set(row["keywords"]) or mood_genres & genres)
        runtime = row["runtime"]
        duration = preferences.get("duration")
        duration_match = bool(runtime and ((duration == "short" and runtime <= 100)
                              or (duration == "medium" and 100 < runtime <= 125)
                              or (duration == "long" and runtime > 125)))
        pace = preferences.get("pace")
        pace_match = (pace == "fast" and bool(genres & {"Action", "Thriller"})) or (
            pace == "slow" and bool(genres & {"Drama", "History"}) and "Action" not in genres
        )
        score = sum(WEIGHTS[key] * value for key, value in {
            "content": affinities[i], "genre": bool(matched_genres), "language": language_match,
            "theme": theme_match, "duration": duration_match, "pace": pace_match,
        }.items())
        if preferred_genres and not matched_genres:
            score += .07 * (preferences.get("openness", 0) / 100)
        score += min(row["vote_count"], 2000) / 2000 * .09 + (row["rating"] or 0) / 10 * .04
        reasons = []
        if affinities[i] >= .12:
            reasons.append("Similar to " + rows[references[i]]["title"])
        if matched_genres:
            reasons.append("Preferred genre: " + ", ".join(matched_genres[:2]))
        if language_match:
            reasons.append("Matches a preferred language")
        if theme_match:
            reasons.append("Matches a selected mood")
        if duration_match:
            reasons.append("Matches preferred runtime")
        if pace_match:
            reasons.append("Genre suggests your preferred pace")
        candidates.append((float(score), row, reasons))
    candidates.sort(key=lambda item: (-item[0], -item[1]["vote_count"]))
    results, seen = [], set()
    genre_counts = {}
    for score, row, reasons in candidates:
        lead = next(iter(row["genres"]), "Other")
        if genre_counts.get(lead, 0) >= max(3, count // 3):
            continue
        genre_counts[lead] = genre_counts.get(lead, 0) + 1
        seen.add(row["movie_id"])
        results.append({**row, "score": round(score, 4), "reasons": reasons or ["Popular with catalog voters"]})
        if len(results) >= count:
            break
    if len(results) < count:
        results.extend({**row, "score": round(score, 4), "reasons": reasons or ["Popular with catalog voters"]}
                       for score, row, reasons in candidates if row["movie_id"] not in seen)
    return "personalized", results[:count]
