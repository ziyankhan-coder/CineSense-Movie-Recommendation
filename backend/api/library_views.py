from collections import Counter

from django.db import IntegrityError, transaction
from django.db.models import Avg
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .auth import account_data, display_name
from .catalog import local_catalog
from .models import Activity, CatalogReference, Collection, CollectionMovie, Review, UserProfile, Watchlist
from .movie_views import card, require_movie
from .recommendation import personalized
from .serializers import (
    ActivitySerializer, CollectionSerializer, MovieIdSerializer, PreferenceSerializer, ReviewSerializer,
)

LIMIT = 200


def save_reference(movie_id):
    row = require_movie(movie_id)
    if row["movie_id"] not in local_catalog():
        CatalogReference.objects.update_or_create(movie_id=movie_id, defaults={"metadata": card(row)})
    return row


def saved_cards(ids, titles=None):
    local = local_catalog()
    external = CatalogReference.objects.in_bulk(set(ids) - local.keys())
    titles = titles or {}
    return [card(local[i]) if i in local else external[i].metadata if i in external else
            {"movie_id": i, "title": titles.get(i) or f"Unavailable catalog entry #{i}", "unavailable": True}
            for i in ids]


def signal_data(user):
    result = {key: [] for key in ("watched", "disliked", "favorite", "watchlist", "liked_ratings")}
    if not user.is_authenticated:
        return result
    for activity in Activity.objects.filter(user=user).order_by("-pk")[:LIMIT]:
        for key in ("watched", "disliked", "favorite"):
            if getattr(activity, key):
                result[key].append(activity.movie_id)
    result["watchlist"] = list(Watchlist.objects.filter(user=user).values_list("movie_id", flat=True)[:LIMIT])
    result["disliked"].extend(Review.objects.filter(user=user, rating__lte=2).values_list("movie_id", flat=True)[:LIMIT])
    result["liked_ratings"] = list(Review.objects.filter(user=user, rating__gte=4).values_list("movie_id", flat=True)[:LIMIT])
    return result


def preference_data(user):
    return UserProfile.objects.filter(user=user).values_list("preferences", flat=True).first() or {}


def taste_profile(preferences, user=None):
    by_genre = Counter()
    preferred_themes = Counter()
    if user is not None and user.is_authenticated:
        for review in Review.objects.filter(user=user)[:LIMIT]:
            row = local_catalog().get(review.movie_id)
            if row:
                by_genre.update(row["genres"])
        saves = saved_cards(list(Watchlist.objects.filter(user=user).values_list("movie_id", flat=True)[:LIMIT]))
    else:
        saves = []
    for movie_id in preferences.get("favorites", []):
        row = local_catalog().get(movie_id)
        if row:
            preferred_themes.update(row["keywords"])
    saved_genres = Counter(genre for row in saves for genre in (row.get("genres") or []))
    return {
        "rated_genres": dict(by_genre.most_common(8)),
        "saved_genres": dict(saved_genres.most_common(8)),
        "favorite_themes": dict(preferred_themes.most_common(6)),
        "saved_genre_count": len(saved_genres),
    }


@extend_schema(responses=dict)
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(account_data(request.user))


@extend_schema_view(
    get=extend_schema(responses=dict), patch=extend_schema(request=PreferenceSerializer, responses=dict),
    delete=extend_schema(responses={204: None}),
)
@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def preferences(request):
    if request.method == "GET":
        values = preference_data(request.user)
    else:
        form = PreferenceSerializer(data=request.data, partial=True)
        if request.method == "PATCH":
            form.is_valid(raise_exception=True)
        with transaction.atomic():
            profile, _ = UserProfile.objects.select_for_update().get_or_create(user=request.user)
            values = {} if request.method == "DELETE" else {**profile.preferences, **form.validated_data}
            profile.preferences = values
            profile.save(update_fields=["preferences"])
        if request.method == "DELETE":
            return Response(status=204)
    return Response({"preferences": values, "analytics": taste_profile(values, request.user)})


@extend_schema(request=PreferenceSerializer, responses=dict)
@api_view(["POST"])
def taste_preview(request):
    form = PreferenceSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    return Response({"preferences": form.validated_data, "analytics": taste_profile(form.validated_data)})


@extend_schema_view(get=extend_schema(responses=dict), post=extend_schema(request=PreferenceSerializer, responses=dict))
@api_view(["GET", "POST"])
def recommendations(request):
    if request.method == "POST":
        form = PreferenceSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        values = form.validated_data
    else:
        values = preference_data(request.user) if request.user.is_authenticated else {}
    source, rows = personalized(values, signal_data(request.user))
    return Response({"source": source, "results": [card(row) for row in rows]})


@extend_schema_view(get=extend_schema(responses=dict), post=extend_schema(request=MovieIdSerializer, responses=dict))
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def watchlist(request):
    items = Watchlist.objects.filter(user=request.user)
    if request.method == "POST":
        form = MovieIdSerializer(data=request.data)
        form.is_valid(raise_exception=True)
        row = save_reference(form.validated_data["movie_id"])
        _, created = items.get_or_create(user=request.user, movie_id=row["movie_id"], defaults={"movie_title": row["title"]})
        return Response(card(row), status=201 if created else 200)
    items = list(items[:LIMIT])
    return Response({"count": Watchlist.objects.filter(user=request.user).count(),
                     "results": saved_cards([item.movie_id for item in items],
                                            {item.movie_id: item.movie_title for item in items})})


@extend_schema(responses={204: None})
@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def watchlist_item(request, movie_id):
    Watchlist.objects.filter(user=request.user, movie_id=movie_id).delete()
    return Response(status=204)


def review_data(review, viewer):
    return {"id": review.pk, "username": display_name(review.user), "rating": review.rating,
            "comment": review.comment, "spoiler": review.spoiler, "created_on": review.created_on.isoformat(),
            "mine": viewer.is_authenticated and viewer.pk == review.user_id}


@extend_schema_view(get=extend_schema(responses=dict), post=extend_schema(request=ReviewSerializer, responses=dict),
                    delete=extend_schema(responses={204: None}))
@api_view(["GET", "POST", "DELETE"])
def reviews(request, movie_id):
    queryset = Review.objects.filter(movie_id=movie_id)
    if request.method == "GET":
        require_movie(movie_id)
        average = queryset.aggregate(average=Avg("rating"))["average"]
        return Response({"average_rating": round(average, 1) if average is not None else None,
                         "total_reviews": queryset.count(),
                         "reviews": [review_data(r, request.user) for r in queryset.select_related("user")[:50]]})
    if not request.user.is_authenticated:
        return Response({"detail": "Sign in to manage a review."}, status=401)
    if request.method == "DELETE":
        queryset.filter(user=request.user).delete()
        return Response(status=204)
    row = save_reference(movie_id)
    form = ReviewSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    review, created = Review.objects.update_or_create(
        user=request.user, movie_id=movie_id, defaults={"movie_title": row["title"], **form.validated_data},
    )
    return Response(review_data(review, request.user), status=201 if created else 200)


@extend_schema(request=ActivitySerializer, responses=dict)
@api_view(["PATCH"])
@permission_classes([IsAuthenticated])
def activity_view(request, movie_id):
    save_reference(movie_id)
    form = ActivitySerializer(data=request.data)
    form.is_valid(raise_exception=True)
    values = form.validated_data
    with transaction.atomic():
        activity, _ = Activity.objects.select_for_update().get_or_create(user=request.user, movie_id=movie_id)
        for key in ("watched", "favorite", "disliked"):
            if key in values:
                setattr(activity, key, values[key])
        if values.get("favorite"):
            activity.disliked = False
        elif values.get("disliked"):
            activity.favorite = False
        if "explored" in values:
            activity.explored_on = timezone.now() if values["explored"] else None
        activity.save(update_fields=["favorite", "watched", "disliked", "explored_on"])
    return Response({**{key: getattr(activity, key) for key in ("favorite", "watched", "disliked")},
                     "explored_on": activity.explored_on})


@extend_schema(responses={204: None})
@api_view(["DELETE"])
@permission_classes([IsAuthenticated])
def history(request):
    Activity.objects.filter(user=request.user, explored_on__isnull=False).update(explored_on=None)
    return Response(status=204)


@extend_schema(responses=dict)
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def library(request):
    user = request.user
    items = Watchlist.objects.filter(user=user)
    saved = list(items[:LIMIT])
    movies = Activity.objects.filter(user=user)
    own_reviews = Review.objects.filter(user=user)
    reviewed = list(own_reviews[:LIMIT])
    rated_cards = saved_cards([review.movie_id for review in reviewed], {r.movie_id: r.movie_title for r in reviewed})
    response = {
        "watchlist": saved_cards([item.movie_id for item in saved], {item.movie_id: item.movie_title for item in saved}),
        "reviews": [{**review_data(review, user), "movie": row} for review, row in zip(reviewed, rated_cards)],
        "stats": {"watchlist": items.count(), "reviews": own_reviews.count()},
    }
    for label, queryset in (
        ("favorite", movies.filter(favorite=True).order_by("-pk")),
        ("watched", movies.filter(watched=True).order_by("-pk")),
        ("disliked", movies.filter(disliked=True).order_by("-pk")),
        ("recent", movies.filter(explored_on__isnull=False).order_by("-explored_on")),
    ):
        response[label] = saved_cards(list(queryset.values_list("movie_id", flat=True)[:LIMIT]))
        response["stats"][label] = queryset.count()
    return Response(response)


def collection_data(collection):
    return {"id": collection.pk, "name": collection.name, "count": collection.entries.count()}


def validate_name(request):
    form = CollectionSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    return form.validated_data["name"]


@extend_schema_view(get=extend_schema(operation_id="collections_list", responses=dict), post=extend_schema(request=CollectionSerializer, responses=dict))
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def collections(request):
    own = Collection.objects.filter(user=request.user)
    if request.method == "GET":
        return Response({"results": [collection_data(value) for value in own.prefetch_related("entries")[:100]]})
    name = validate_name(request)
    try:
        with transaction.atomic():
            result = own.create(user=request.user, name=name)
    except IntegrityError:
        raise ValidationError({"name": "A collection with this name already exists."}) from None
    return Response(collection_data(result), status=201)


@extend_schema_view(get=extend_schema(operation_id="collections_detail", responses=dict), patch=extend_schema(request=CollectionSerializer, responses=dict),
                    delete=extend_schema(responses={204: None}))
@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated])
def collection(request, collection_id):
    own = get_object_or_404(Collection, pk=collection_id, user=request.user)
    if request.method == "DELETE":
        own.delete()
        return Response(status=204)
    if request.method == "PATCH":
        own.name = validate_name(request)
        try:
            with transaction.atomic():
                own.save(update_fields=["name"])
        except IntegrityError:
            raise ValidationError({"name": "A collection with this name already exists."}) from None
    return Response({**collection_data(own),
                     "results": saved_cards(list(own.entries.values_list("movie_id", flat=True)[:LIMIT]))})


@extend_schema_view(put=extend_schema(request=None, responses={204: None}), delete=extend_schema(responses={204: None}))
@api_view(["PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def collection_movie(request, collection_id, movie_id):
    own = get_object_or_404(Collection, pk=collection_id, user=request.user)
    if request.method == "DELETE":
        own.entries.filter(movie_id=movie_id).delete()
    else:
        save_reference(movie_id)
        CollectionMovie.objects.get_or_create(collection=own, movie_id=movie_id)
    return Response(status=204)
