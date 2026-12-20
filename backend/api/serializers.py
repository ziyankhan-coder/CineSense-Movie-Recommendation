from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .catalog import MOODS, supported_values

User = get_user_model()


class RegistrationSerializer(serializers.Serializer):
    username = serializers.RegexField(r"^[\w.+-]+$", max_length=150)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(min_length=8, max_length=128, trim_whitespace=False, write_only=True)

    def validate(self, attrs):
        attrs["username"] = attrs["username"].lower()
        if User.objects.filter(username__iexact=attrs["username"]).exists():
            raise serializers.ValidationError({"username": "This username is taken."})
        candidate = User(username=attrs["username"], email=attrs["email"])
        try:
            password_validation.validate_password(attrs["password"], candidate)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=254)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class GoogleSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=6000, trim_whitespace=False, write_only=True)


class MovieFilterSerializer(serializers.Serializer):
    q = serializers.CharField(max_length=120, required=False, allow_blank=True)
    genre = serializers.CharField(max_length=32, required=False)
    language = serializers.RegexField(r"^[a-z]{2,3}$", required=False)
    actor = serializers.CharField(max_length=90, required=False)
    director = serializers.CharField(max_length=90, required=False)
    year_min = serializers.IntegerField(min_value=1870, max_value=2100, required=False)
    year_max = serializers.IntegerField(min_value=1870, max_value=2100, required=False)
    runtime_min = serializers.IntegerField(min_value=1, max_value=1000, required=False)
    runtime_max = serializers.IntegerField(min_value=1, max_value=1000, required=False)
    min_rating = serializers.FloatField(min_value=0, max_value=10, required=False)
    sort = serializers.ChoiceField(["relevance", "popularity", "rating", "release"], required=False)
    local_only = serializers.BooleanField(required=False)
    page = serializers.IntegerField(min_value=1, max_value=1000, default=1)
    page_size = serializers.IntegerField(min_value=1, max_value=40, default=20)

    def validate(self, attrs):
        for low, high in (("year_min", "year_max"), ("runtime_min", "runtime_max")):
            if low in attrs and high in attrs and attrs[low] > attrs[high]:
                raise serializers.ValidationError({high: "Maximum must be at least the minimum."})
        if "genre" in attrs and attrs["genre"] not in supported_values()["genres"]:
            raise serializers.ValidationError({"genre": "Unknown genre."})
        return attrs


class MovieIdSerializer(serializers.Serializer):
    movie_id = serializers.IntegerField(min_value=1, max_value=2147483647)


class ReviewSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(max_length=2000, allow_blank=True, default="")
    spoiler = serializers.BooleanField(default=False)


class PreferenceSerializer(serializers.Serializer):
    genres = serializers.ListField(child=serializers.CharField(max_length=32), max_length=12, required=False)
    languages = serializers.ListField(child=serializers.RegexField(r"^[a-z]{2,3}$"), max_length=10, required=False)
    moods = serializers.ListField(child=serializers.ChoiceField(list(MOODS)), max_length=8, required=False)
    favorites = serializers.ListField(child=serializers.IntegerField(min_value=1, max_value=2147483647), max_length=12, required=False)
    pace = serializers.ChoiceField(["slow", "balanced", "fast", ""], required=False)
    duration = serializers.ChoiceField(["short", "medium", "long", ""], required=False)
    openness = serializers.IntegerField(min_value=0, max_value=100, required=False)

    def validate_genres(self, genres):
        if not set(genres) <= set(supported_values()["genres"]):
            raise serializers.ValidationError("Choose genres from the catalog.")
        return list(dict.fromkeys(genres))

    def validate_favorites(self, ids):
        from .catalog import local_catalog
        if not set(ids) <= local_catalog().keys():
            raise serializers.ValidationError("Choose favorites from the local catalog.")
        return list(dict.fromkeys(ids))


class ActivitySerializer(serializers.Serializer):
    favorite = serializers.BooleanField(required=False)
    watched = serializers.BooleanField(required=False)
    disliked = serializers.BooleanField(required=False)
    explored = serializers.BooleanField(required=False)

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("Select an activity action.")
        if attrs.get("favorite") and attrs.get("disliked"):
            raise serializers.ValidationError("Favorite and dislike cannot both be active.")
        return attrs


class CollectionSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=80)


class MoodSerializer(serializers.Serializer):
    mood = serializers.ChoiceField(list(MOODS), required=False)
    q = serializers.CharField(max_length=500, required=False, allow_blank=True)

    def validate(self, attrs):
        if not attrs.get("mood") and not attrs.get("q"):
            raise serializers.ValidationError("Choose a mood or enter a search query.")
        return attrs


class HistorySerializer(serializers.Serializer):
    message = serializers.CharField(max_length=500)
    movie_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), max_length=6, default=list)


class ChatSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=500)
    history = HistorySerializer(many=True, max_length=6, required=False)
    personalize = serializers.BooleanField(default=False)


class IntentSerializer(serializers.Serializer):
    action = serializers.ChoiceField(["discover", "compare", "greeting"])
    titles = serializers.ListField(child=serializers.CharField(max_length=100), max_length=3, required=False)
    query = serializers.CharField(max_length=250, allow_blank=True, required=False)
    mood = serializers.ChoiceField(list(MOODS), required=False)
    filters = MovieFilterSerializer(required=False)
