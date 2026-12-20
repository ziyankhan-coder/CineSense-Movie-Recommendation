"""Adapters for clients on the original unversioned API."""
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .catalog import trending
from .concierge import ConciergeThrottle, answer
from .library_views import save_reference
from .models import Watchlist
from .movie_views import require_movie
from .recommendation import content_search, exact_title, neighbors, search
from .serializers import MoodSerializer, MovieIdSerializer


def movie_rows(rows):
    return [{"movie_id": row["movie_id"], "title": row["title"],
             "overview": row.get("overview", ""), "rating": row.get("rating"),
             "genres": ", ".join(row.get("genres") or [])} for row in rows]


@extend_schema(exclude=True)
@api_view(["GET"])
def category(request, key="popular"):
    filters = {
        "bollywood": {"language": "hi"}, "action": {"genre": "Action"},
        "scifi": {"genre": "Science Fiction"}, "comedy": {"genre": "Comedy"},
    }
    rows = trending()[1] if key == "popular" else search({**filters[key], "sort": "popularity"})
    return Response(movie_rows(rows[:20]))


@extend_schema(exclude=True)
@api_view(["GET"])
def recommend(request):
    title = request.query_params.get("title", "").strip()
    if not 1 <= len(title) <= 120:
        raise ValidationError({"title": "Enter a movie title."})
    row = exact_title(title)
    if row is None:
        raise NotFound("Movie not found.")
    return Response(movie_rows(neighbors(row["movie_id"], 5)))


@extend_schema(exclude=True)
@api_view(["GET"])
def mood(request):
    form = MoodSerializer(data=request.query_params)
    form.is_valid(raise_exception=True)
    return Response(movie_rows(content_search(form.validated_data.get("q", ""),
                                             mood=form.validated_data.get("mood"), count=15)))


@extend_schema(exclude=True)
@api_view(["GET"])
def trailer(request):
    title = request.query_params.get("title", "")
    row = exact_title(title[:120])
    if row:
        row = require_movie(row["movie_id"], enrich=True)
    if not row or not row.get("trailer"):
        raise NotFound("A verified official trailer is unavailable.")
    return Response({"video_id": row["trailer"]})


@extend_schema(exclude=True)
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def watchlist(request):
    own = Watchlist.objects.filter(user=request.user)
    if request.method == "GET":
        return Response([{"movie_id": item.movie_id, "title": item.movie_title} for item in own[:200]])
    form = MovieIdSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    movie_id = form.validated_data["movie_id"]
    if own.filter(movie_id=movie_id).delete()[0]:
        return Response({"added": False})
    row = save_reference(movie_id)
    own.get_or_create(user=request.user, movie_id=movie_id, defaults={"movie_title": row["title"]})
    return Response({"added": True})


@extend_schema(exclude=True)
@api_view(["POST"])
@throttle_classes([ConciergeThrottle])
def chat(request):
    data = answer(request)
    data["movies"] = movie_rows(data["movies"])
    return Response(data)
