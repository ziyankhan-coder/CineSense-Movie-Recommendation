from django.urls import path
from drf_spectacular.utils import extend_schema
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenRefreshView

from . import auth, concierge, legacy, library_views as library, movie_views as movies

class LegacyRefreshView(TokenRefreshView):
    throttle_classes = [auth.AuthenticationThrottle]

    @extend_schema(exclude=True)
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)


urlpatterns = [
    path("v1/health/", movies.health),
    path("v1/home/", movies.home),
    path("v1/movies/", movies.movies),
    path("v1/movies/options/", movies.options),
    path("v1/movies/featured/", movies.featured),
    path("v1/movies/trending/", movies.popular_movies),
    path("v1/movies/search/", movies.movie_search),
    path("v1/movies/<int:movie_id>/", movies.details),
    path("v1/movies/<int:movie_id>/similar/", movies.similar),
    path("v1/movies/<int:movie_id>/trailer/", movies.trailer),
    path("v1/movies/<int:movie_id>/reviews/", library.reviews),
    path("v1/recommendations/mood/", movies.mood),
    path("v1/recommendations/personalized/", library.recommendations),
    path("v1/ai/chat/", concierge.chat),
    path("v1/editorial/", movies.editorial),
    path("v1/editorial/<slug:slug>/", movies.editorial_detail),
    path("v1/session/csrf/", auth.csrf),
    path("v1/session/register/", auth.register),
    path("v1/session/login/", auth.login),
    path("v1/session/google/", auth.google),
    path("v1/session/refresh/", auth.refresh),
    path("v1/session/logout/", auth.logout),
    path("v1/users/me/", library.me),
    path("v1/users/me/preferences/", library.preferences),
    path("v1/taste/preview/", library.taste_preview),
    path("v1/library/", library.library),
    path("v1/library/history/", library.history),
    path("v1/library/activity/<int:movie_id>/", library.activity_view),
    path("v1/watchlist/", library.watchlist),
    path("v1/watchlist/<int:movie_id>/", library.watchlist_item),
    path("v1/collections/", library.collections),
    path("v1/collections/<int:collection_id>/", library.collection),
    path("v1/collections/<int:collection_id>/movies/<int:movie_id>/", library.collection_movie),
    path("v1/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("v1/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
    path("movies/", legacy.category),
    path("bollywood/", legacy.category, {"key": "bollywood"}),
    path("action/", legacy.category, {"key": "action"}),
    path("scifi/", legacy.category, {"key": "scifi"}),
    path("comedy/", legacy.category, {"key": "comedy"}),
    path("recommend/", legacy.recommend),
    path("mood-search/", legacy.mood),
    path("trailer/", legacy.trailer),
    path("register/", auth.register),
    path("login/", auth.legacy_login),
    path("google-login/", auth.legacy_google),
    path("token/refresh/", LegacyRefreshView.as_view()),
    path("watchlist/", legacy.watchlist),
    path("reviews/<int:movie_id>/", library.reviews),
    path("chat/", legacy.chat),
]
