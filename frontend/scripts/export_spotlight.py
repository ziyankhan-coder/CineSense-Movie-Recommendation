"""Refresh the small set of poster-backed films used during API startup.

Run with the backend environment, from the repository root. No network calls.
"""
import json
import os
import sys
from pathlib import Path

import django

frontend = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(frontend.parent / "backend"))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
django.setup()

from api.catalog import local_catalog, popularity  # noqa: E402
from api.movie_views import FEATURED  # noqa: E402
from api.recommendation import neighbors  # noqa: E402

catalog = local_catalog()
rows = sorted(catalog.values(), key=popularity, reverse=True)
cards = []
for row in rows:
    if not row.get("poster_local"):
        continue
    card = {key: row[key] for key in (
        "movie_id", "title", "year", "runtime", "genres", "language",
        "rating", "poster_local", "backdrop_local",
    ) if row.get(key) is not None}
    if row["movie_id"] in FEATURED:
        card.update({key: row[key] for key in (
            "directors", "cast", "release_date", "tagline", "vote_count",
            "trailer", "source", "overview",
        )})
    cards.append(card)
with_art = {card["movie_id"] for card in cards if card.get("backdrop_local")}
data = {"featured": [i for i in FEATURED if i in with_art], "films": cards}
if not data["featured"]:
    raise ValueError("The spotlight needs a featured film with local artwork.")
(frontend / "src/lib/spotlight.json").write_text(
    json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
)

# Keep the ranking and its explanations identical to the API, including tie order.
similar = {}
for movie_id in data["featured"]:
    similar[movie_id] = [
        {key: row[key] for key in (
            "movie_id", "title", "year", "genres", "runtime", "language",
            "rating", "poster_local", "poster", "reasons",
        ) if row.get(key) is not None}
        for row in neighbors(movie_id)
    ]
(frontend / "src/lib/related.json").write_text(
    json.dumps(similar, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
)
