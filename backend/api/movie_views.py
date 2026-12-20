import hashlib
from math import ceil

from django.conf import settings
from django.core.cache import cache
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from .catalog import COLLECTIONS, local_catalog, movie, movie_summary, supported_values, trending
from .recommendation import content_search, neighbors, search
from .serializers import MoodSerializer, MovieFilterSerializer

FEATURED = (157336, 27205, 286217, 329865, 244786)


class CatalogThrottle(ScopedRateThrottle):
    def allow_request(self, request, view):
        view.throttle_scope = "catalog"
        return super().allow_request(request, view)


def require_movie(movie_id, enrich=False):
    if not 0 < movie_id <= 2147483647:
        raise NotFound("Movie not found in the catalog.")
    row = movie(movie_id, enrich=enrich)
    if not row:
        raise NotFound("Movie unavailable in the catalog.")
    return row


def card(row):
    fields = movie_summary(row)
    return {**fields, **{k: row[k] for k in ("score", "reasons") if k in row}}


def collection_info(slug, config):
    title, description, filters = config
    rows = search({**filters, "sort": "popularity", "local_only": True})
    cover = next((row for row in rows if row.get("backdrop")), None)
    return {"slug": slug, "title": title, "description": description, "count": len(rows),
            "cover": (cover.get("backdrop_local") or cover["backdrop"]) if cover else None}, rows


@extend_schema(responses=dict)
@api_view(["GET"])
def health(request):
    return Response({"status": "ok", "catalog": "tmdb_snapshot",
                     "tmdb_configured": bool(settings.TMDB_READ_TOKEN),
                     "gemini_configured": bool(settings.GEMINI_API_KEY)})


@extend_schema(responses=dict)
@api_view(["GET"])
def options(request):
    return Response(supported_values())


@extend_schema(responses=dict)
@api_view(["GET"])
@throttle_classes([CatalogThrottle])
def home(request):
    result = cache.get("catalog:home")
    if result is None:
        source, popular = trending()
        curated = [local_catalog()[i] for i in FEATURED if i in local_catalog()]
        result = {
            "featured": [card(row) for row in curated],
            "source": source, "popular": [card(row) for row in popular[:12]],
            "collections": [collection_info(slug, config)[0] for slug, config in COLLECTIONS.items()],
        }
        cache.set("catalog:home", result, 90)
    return Response(result)


@extend_schema(operation_id="catalog_list", parameters=[MovieFilterSerializer], responses=dict)
@api_view(["GET"])
@throttle_classes([CatalogThrottle])
def movies(request):
    return filter_results(request)


@extend_schema(operation_id="catalog_search", parameters=[MovieFilterSerializer], responses=dict)
@api_view(["GET"])
@throttle_classes([CatalogThrottle])
def movie_search(request):
    return filter_results(request)


def filter_results(request):
    form = MovieFilterSerializer(data=request.query_params)
    form.is_valid(raise_exception=True)
    filters = dict(form.validated_data)
    page, size = filters.pop("page"), filters.pop("page_size")
    digest = hashlib.sha256(repr(sorted(filters.items())).encode()).hexdigest()
    key = f"catalog:search:{digest}"
    rows = cache.get(key)
    if rows is None:
        rows = [card(row) for row in search(filters)]
        cache.set(key, rows, 60)
    start = (page - 1) * size
    return Response({"count": len(rows), "page": page, "pages": ceil(len(rows) / size),
                     "results": rows[start:start + size]})


@extend_schema(responses=dict)
@api_view(["GET"])
def featured(request):
    rows = local_catalog()
    return Response({"results": [card(rows[key]) for key in FEATURED if key in rows]})


@extend_schema(responses=dict)
@api_view(["GET"])
@throttle_classes([CatalogThrottle])
def popular_movies(request):
    source, rows = trending()
    return Response({"source": source, "results": [card(row) for row in rows]})


@extend_schema(responses=dict)
@api_view(["GET"])
@throttle_classes([CatalogThrottle])
def details(request, movie_id):
    return Response(require_movie(movie_id, enrich=True))


@extend_schema(responses=dict)
@api_view(["GET"])
@throttle_classes([CatalogThrottle])
def similar(request, movie_id):
    row = require_movie(movie_id)
    rows = neighbors(movie_id)
    if not rows and row.get("overview"):
        rows = [item for item in content_search(row["overview"][:250], count=12)
                if item["movie_id"] != movie_id][:10]
    return Response({"results": [card(item) for item in rows]})


@extend_schema(responses=dict)
@api_view(["GET"])
@throttle_classes([CatalogThrottle])
def trailer(request, movie_id):
    row = require_movie(movie_id, enrich=True)
    if not row.get("trailer"):
        raise NotFound("A verified official trailer is unavailable.")
    return Response({"video_id": row["trailer"], "site": "YouTube"})


@extend_schema(request=MoodSerializer, responses=dict)
@api_view(["POST"])
@throttle_classes([CatalogThrottle])
def mood(request):
    form = MoodSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    values = form.validated_data
    rows = content_search(values.get("q", ""), mood=values.get("mood"))
    return Response({"results": [card(row) for row in rows]})


@extend_schema(operation_id="editorial_list", responses=dict)
@api_view(["GET"])
def editorial(request):
    results = cache.get("catalog:editorial")
    if results is None:
        results = [collection_info(slug, config)[0] for slug, config in COLLECTIONS.items()]
        cache.set("catalog:editorial", results, 600)
    return Response({"results": results})


@extend_schema(responses=dict)
@api_view(["GET"])
def editorial_detail(request, slug):
    if slug not in COLLECTIONS:
        raise NotFound("Collection not found.")
    info, rows = collection_info(slug, COLLECTIONS[slug])
    return Response({**info, "results": [card(row) for row in rows[:30]]})
