from django.conf import settings
from django.db import models

User = settings.AUTH_USER_MODEL


class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    bio = models.TextField(max_length=500, blank=True)
    avatar_url = models.URLField(max_length=200, blank=True)
    google_subject = models.CharField(max_length=255, unique=True, null=True, blank=True)
    preferences = models.JSONField(default=dict, blank=True)


class Watchlist(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="watchlist")
    movie_id = models.IntegerField()
    movie_title = models.CharField(max_length=255)
    added_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "movie_id")
        ordering = ["-added_on", "-id"]


class Review(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reviews")
    movie_id = models.IntegerField(db_index=True)
    movie_title = models.CharField(max_length=255)
    rating = models.IntegerField()
    comment = models.TextField(blank=True)
    spoiler = models.BooleanField(default=False)
    created_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "movie_id")
        ordering = ["-created_on", "-id"]
        constraints = [
            models.CheckConstraint(condition=models.Q(rating__range=(1, 5)), name="review_rating_1_to_5")
        ]


class Activity(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="movie_activity")
    movie_id = models.PositiveIntegerField()
    favorite = models.BooleanField(default=False)
    watched = models.BooleanField(default=False)
    disliked = models.BooleanField(default=False)
    explored_on = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=("user", "movie_id"), name="unique_movie_activity"),
            models.CheckConstraint(
                condition=~models.Q(favorite=True, disliked=True), name="movie_reaction_consistent"
            ),
        ]
        indexes = [models.Index(fields=("user", "-explored_on"))]


class Collection(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="collections")
    name = models.CharField(max_length=80)
    created_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_on", "-id"]
        constraints = [
            models.UniqueConstraint(
                models.functions.Lower("name"), "user", name="unique_user_collection_name"
            )
        ]


class CollectionMovie(models.Model):
    collection = models.ForeignKey(Collection, on_delete=models.CASCADE, related_name="entries")
    movie_id = models.PositiveIntegerField()
    added_on = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-added_on", "-id"]
        constraints = [
            models.UniqueConstraint(fields=("collection", "movie_id"), name="unique_collection_movie")
        ]


class CatalogReference(models.Model):
    movie_id = models.PositiveIntegerField(primary_key=True)
    metadata = models.JSONField()
