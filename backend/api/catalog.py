"""A TMDB-ID catalog with a local snapshot and optional live provider."""
import csv
import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from threading import Lock

from django.conf import settings

from .providers import IMAGE_ROOT, tmdb

MOODS = {
    "feel-good": ("Comedy", "friendship", "family"),
    "thought-provoking": ("Science Fiction", "philosophy", "dystopia"),
    "emotional": ("Drama", "loss", "family"),
    "adventurous": ("Adventure", "journey", "exploration"),
    "mysterious": ("Mystery", "investigation", "secret"),
    "inspiring": ("Drama", "inspiration", "sport"),
    "nostalgic": ("Family", "childhood", "coming of age"),
    "suspenseful": ("Thriller", "suspense", "survival"),
}
MOOD_VALUES = list(MOODS)
TMDB_GENRES = {
    28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime",
    99: "Documentary", 18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History",
    27: "Horror", 10402: "Music", 9648: "Mystery", 10749: "Romance", 878: "Science Fiction",
    10770: "TV Movie", 53: "Thriller", 10752: "War", 37: "Western",
}
COLLECTIONS = {
    "beyond-the-stars": ("Beyond the Stars", "Journeys into the unknown, from distant galaxies to the edges of time.", {"genre": "Science Fiction"}),
    "cinema-that-makes-you-think": ("Cinema That Makes You Think", "Intricate stories with ideas worth sitting with.", {"genre": "Mystery", "min_rating": 6.5}),
    "hidden-masterpieces": ("Hidden Masterpieces", "Acclaimed films that reached a smaller audience.", {"min_rating": 7, "max_votes": 400}),
    "stories-that-stay": ("Stories That Stay With You", "Human stories that linger long after the credits.", {"genre": "Drama", "min_rating": 7.5}),
    "indian-cinema": ("Indian Cinema Highlights", "Explore Hindi-language films in the catalog.", {"language": "hi"}),
    "weekend-picks": ("Weekend Movie Picks", "Warm, witty films with room for a second feature.", {"genre": "Comedy", "runtime_max": 110}),
    "extraordinary-worlds": ("Extraordinary Worlds", "Fantasy films built around places worth getting lost in.", {"genre": "Fantasy"}),
}
IMAGE_PATH = re.compile(r"^/[A-Za-z0-9]+\.(?:jpg|png|webp)$")
TRAILER_KEY = re.compile(r"^[A-Za-z0-9_-]{11}$")
_catalog_lock = Lock()


def normalized(value):
    return " ".join(re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", value).casefold()))


def image_url(path, size):
    return f"{IMAGE_ROOT}/{size}{path}" if isinstance(path, str) and IMAGE_PATH.fullmatch(path) else None


def list_names(rows):
    return [row["name"] for row in rows if row.get("name")]


def artwork(paths):
    return {
        "poster": image_url(paths.get("poster_path"), "w342"),
        "poster_large": image_url(paths.get("poster_path"), "w500"),
        "poster_local": paths.get("poster_local"),
        "backdrop": image_url(paths.get("backdrop_path"), "w1280"),
        "backdrop_small": image_url(paths.get("backdrop_path"), "w780"),
        "backdrop_local": paths.get("backdrop_local"),
    }


@lru_cache(maxsize=1)
def _load_catalog():
    data_dir = settings.BASE_DIR / "data"
    art = json.loads((data_dir / "artwork.json").read_text(encoding="utf-8"))
    credits = {}
    with (data_dir / "tmdb_5000_credits.csv").open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            credits[int(row["movie_id"])] = (
                list_names(json.loads(row["cast"])[:8]),
                list_names([person for person in json.loads(row["crew"]) if person.get("job") == "Director"]),
            )
    rows = {}
    with (data_dir / "tmdb_5000_movies.csv").open(encoding="utf-8", newline="") as stream:
        for row in csv.DictReader(stream):
            movie_id = int(row["id"])
            cast, directors = credits.get(movie_id, ([], []))
            date = row["release_date"]
            votes = int(row["vote_count"])
            art_record = art.get(str(movie_id), {})
            rows[movie_id] = {
                "movie_id": movie_id, "title": row["title"], "original_title": row["original_title"],
                "release_date": date or None, "year": int(date[:4]) if date else None,
                "runtime": int(float(row["runtime"])) if row["runtime"] and float(row["runtime"]) > 0 else None,
                "language": row["original_language"], "genres": list_names(json.loads(row["genres"])),
                "keywords": list_names(json.loads(row["keywords"])), "cast": cast[:6],
                "directors": directors, "overview": row["overview"], "tagline": row["tagline"],
                "rating": float(row["vote_average"]) if votes else None, "vote_count": votes,
                "popularity": float(row["popularity"]), "source": "tmdb_snapshot",
                "trailer": art_record.get("trailer"),
                **artwork(art_record),
            }
    editorial = json.loads((data_dir / "editorial_catalog.json").read_text(encoding="utf-8"))
    for entry in editorial:
        rows.setdefault(entry["movie_id"], {
            **entry, "popularity": 0.0, "source": "tmdb_snapshot", "trailer": None, **artwork(entry),
        })
    return rows


def local_catalog():
    with _catalog_lock:
        return _load_catalog()


def provider_movie(data, base=None):
    base = base or {}
    payload = {**base, "movie_id": data["id"], "title": data["title"], "source": "tmdb_live"}
    for key in ("original_title", "overview", "tagline", "runtime", "popularity", "vote_count"):
        if key in data:
            payload[key] = data[key]
    date = data.get("release_date")
    if date and date[:4].isdigit():
        payload.update(release_date=date, year=int(date[:4]))
    if data.get("original_language"):
        payload["language"] = data["original_language"]
    if "vote_average" in data:
        payload["rating"] = data["vote_average"] if data.get("vote_count") else None
    if "genres" in data:
        payload["genres"] = list_names(data["genres"])
    elif "genre_ids" in data and not payload.get("genres"):
        payload["genres"] = [TMDB_GENRES[i] for i in data["genre_ids"] if i in TMDB_GENRES]
    if "credits" in data:
        payload["cast"] = list_names(data["credits"].get("cast", [])[:6])
        payload["directors"] = list_names([p for p in data["credits"].get("crew", []) if p.get("job") == "Director"])
    if "keywords" in data:
        payload["keywords"] = list_names(data["keywords"].get("keywords", []))
    payload.update({k: v for k, v in artwork(data).items() if v})
    for video in data.get("videos", {}).get("results", []):
        key = video.get("key", "")
        if video.get("official") and video.get("site") == "YouTube" and video.get("type") == "Trailer" and TRAILER_KEY.fullmatch(key):
            payload["trailer"] = key
            break
    return payload


def movie(movie_id, enrich=False):
    base = local_catalog().get(movie_id)
    if enrich or base is None:
        data = tmdb(f"movie/{movie_id}", append_to_response="credits,videos,keywords")
        if data and data.get("id") == movie_id and data.get("title"):
            return provider_movie(data, base)
    return base


def movie_summary(row):
    return {key: row.get(key) for key in (
        "movie_id", "title", "year", "genres", "language", "runtime", "rating", "vote_count",
        "poster", "poster_large", "poster_local", "backdrop", "backdrop_small", "backdrop_local",
        "overview", "source"
    )}


def popularity(row):
    return (row["vote_count"] >= 100, row["popularity"], row["vote_count"])


def trending():
    live = tmdb("trending/movie/week")
    if live and live.get("results"):
        items = [provider_movie(item, local_catalog().get(item["id"])) for item in live["results"]
                 if item.get("id") and item.get("title")]
        if items:
            return "trending", items[:20]
    return "popular_snapshot", sorted(local_catalog().values(), key=popularity, reverse=True)[:20]


@lru_cache(maxsize=1)
def supported_values():
    rows = local_catalog().values()
    return {
        "genres": sorted({item for row in rows for item in row["genres"]}),
        "languages": sorted({row["language"] for row in rows}),
        "moods": list(MOODS),
    }


def matches_filters(row, filters):
    if filters.get("genre") and filters["genre"] not in (row.get("genres") or []):
        return False
    if filters.get("language") and filters["language"] != row.get("language"):
        return False
    for key, field, is_lower in (
        ("year_min", "year", True), ("year_max", "year", False),
        ("runtime_min", "runtime", True), ("runtime_max", "runtime", False),
        ("min_rating", "rating", True), ("max_votes", "vote_count", False),
    ):
        target = filters.get(key)
        value = row.get(field)
        if target is not None and (value is None or (value < target if is_lower else value > target)):
            return False
    for field, key in (("actor", "cast"), ("director", "directors")):
        if filters.get(field) and not any(normalized(filters[field]) in normalized(name) for name in row.get(key, [])):
            return False
    return True


@lru_cache(maxsize=1)
def title_index():
    return {row["movie_id"]: tuple({normalized(row["title"]), normalized(row["original_title"])})
            for row in local_catalog().values()}
