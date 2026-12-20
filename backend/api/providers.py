"""Bounded, cached reads from TMDB."""
import hashlib
import logging

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)
IMAGE_ROOT = "https://image.tmdb.org/t/p"
TMDB_ROOT = "https://api.themoviedb.org/3"


def tmdb(path, **params):
    if not settings.TMDB_READ_TOKEN:
        return None
    digest = hashlib.sha256(repr(sorted(params.items())).encode()).hexdigest()
    key = f"tmdb:{path}:{digest}"
    result = cache.get(key)
    if result is not None:
        return result or None
    if cache.get("tmdb:temporarily-unavailable"):
        return None
    try:
        response = requests.get(f"{TMDB_ROOT}/{path}", params=params, timeout=(2, 4),
                                headers={"Authorization": f"Bearer {settings.TMDB_READ_TOKEN}"})
        if response.status_code == 404:
            cache.set(key, {}, 600)
            return None
        response.raise_for_status()
        data = response.json()
        if isinstance(data, dict):
            cache.set(key, data, 900 if path.startswith("trending/") else 21600)
            return data
    except (requests.RequestException, ValueError):
        cache.set("tmdb:temporarily-unavailable", True, 30)
        logger.warning("event=tmdb_unavailable")
    return None
