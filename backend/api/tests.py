from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from .auth import COOKIE
from .catalog import local_catalog
from .models import UserProfile, Watchlist
from .recommendation import neighbors

User = get_user_model()
API = "/api/v1"
MOVIE = 157336


@override_settings(SECURE_SSL_REDIRECT=False)
class CineSenseTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user("ziyan-test", password="SilverOrbit394!")
        self.other = User.objects.create_user("other-test", password="SilverOrbit395!")

    def call_login(self, client, username="ziyan-test"):
        csrf = client.get(f"{API}/session/csrf/").json()["csrf_token"]
        return client.post(f"{API}/session/login/",
                           {"username": username, "password": "SilverOrbit394!"},
                           format="json", HTTP_X_CSRFTOKEN=csrf), csrf

    def test_registration_validates_password_and_username(self):
        endpoint = f"{API}/session/register/"
        invalid = self.client.post(endpoint, {"username": "user", "email": "demo@example.com", "password": "12345678"})
        self.assertEqual(invalid.status_code, 400)
        data = {"username": "Example", "email": "demo@example.com", "password": "PaleMountain940!"}
        self.assertEqual(self.client.post(endpoint, data).status_code, 201)
        self.assertTrue(User.objects.get(username="example").check_password(data["password"]))
        self.assertEqual(self.client.post(endpoint, data).status_code, 400)

    def test_login_csrf_refresh_rotation_and_logout(self):
        client = APIClient(enforce_csrf_checks=True)
        self.assertEqual(client.post(f"{API}/session/login/", {}, format="json").status_code, 403)
        rejected, _ = self.call_login(client, "unknown-test")
        self.assertEqual(rejected.status_code, 401)
        login, csrf = self.call_login(client)
        self.assertEqual(login.status_code, 200, login.content)
        self.assertTrue(login.cookies[COOKIE]["httponly"])
        self.assertNotIn("refresh", login.json())
        original = login.cookies[COOKIE].value
        access = login.json()["access"]
        profile = client.get(f"{API}/users/me/", HTTP_AUTHORIZATION=f"Bearer {access}")
        self.assertEqual(profile.json()["id"], self.user.pk)
        refresh = client.post(f"{API}/session/refresh/", HTTP_X_CSRFTOKEN=csrf)
        self.assertEqual(refresh.status_code, 200, refresh.content)
        self.assertNotEqual(original, refresh.cookies[COOKIE].value)
        self.assertEqual(refresh.json()["user_id"], self.user.pk)
        old = APIClient()
        old.cookies[COOKIE] = original
        self.assertEqual(old.post(f"{API}/session/refresh/").status_code, 401)
        new = refresh.cookies[COOKIE].value
        self.assertEqual(client.post(f"{API}/session/logout/", HTTP_X_CSRFTOKEN=csrf).status_code, 204)
        old.cookies[COOKIE] = new
        self.assertEqual(old.post(f"{API}/session/refresh/").status_code, 401)

    @override_settings(GOOGLE_CLIENT_ID="test-web-client")
    @patch("api.auth.verify_oauth2_token")
    def test_google_requires_verifier_and_uses_subject(self, verify):
        google = f"{API}/session/google/"
        verify.side_effect = ValueError
        self.assertEqual(self.client.post(google, {"token": "opaque-test-credential"}).status_code, 401)
        self.assertEqual(verify.call_args.args[2], "test-web-client")
        verify.side_effect = None
        verify.return_value = {"sub": "fixture-subject", "email": "demo@example.com", "email_verified": True}
        response = self.client.post(google, {"token": "verified-by-mock"})
        self.assertEqual(response.status_code, 200, response.content)
        pk = response.json()["id"]
        verify.return_value["email"] = "changed@example.com"
        self.assertEqual(self.client.post(google, {"token": "verified-by-mock"}).json()["id"], pk)
        self.assertEqual(UserProfile.objects.get(user_id=pk).google_subject, "fixture-subject")
        verify.return_value = {"sub": "other-fixture", "email": "demo@example.com", "email_verified": True}
        self.assertEqual(self.client.post(google, {"token": "verified-by-mock"}).status_code, 409)
        verify.return_value["email_verified"] = False
        self.assertEqual(self.client.post(google, {"token": "verified-by-mock"}).status_code, 401)

    def test_watchlist_idempotence_and_user_isolation(self):
        path = f"{API}/watchlist/"
        self.assertEqual(self.client.post(path, {"movie_id": MOVIE}).status_code, 401)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.post(path, {"movie_id": MOVIE, "title": "untrusted"}).status_code, 201)
        self.assertEqual(self.client.post(path, {"movie_id": MOVIE}).status_code, 200)
        self.assertEqual(self.client.post(path, {"movie_id": 999999999}).status_code, 404)
        saved = Watchlist.objects.get(user=self.user)
        self.assertEqual(saved.movie_title, "Interstellar")
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(path).json()["count"], 0)
        self.assertEqual(self.client.delete(f"{path}{MOVIE}/").status_code, 204)
        self.assertTrue(Watchlist.objects.filter(pk=saved.pk).exists())

    def test_review_validation_and_private_identity(self):
        path = f"{API}/movies/{MOVIE}/reviews/"
        self.client.force_authenticate(self.user)
        self.user.username = "hidden-email@example.com"
        self.user.save(update_fields=["username"])
        for rating in (0, 6, 3.5):
            self.assertEqual(self.client.post(path, {"rating": rating}).status_code, 400)
        self.assertEqual(self.client.post(path, {"rating": 4, "comment": "Spoiler", "spoiler": True}).status_code, 201)
        self.client.force_authenticate(self.other)
        self.client.delete(path)
        review = self.client.get(path).json()["reviews"][0]
        self.assertEqual(review["username"], "CineSense member")
        self.assertTrue(review["spoiler"])
        self.assertFalse(review["mine"])

    def test_collection_owner_and_activity_rules(self):
        self.client.force_authenticate(self.user)
        base = f"{API}/collections/"
        collection = self.client.post(base, {"name": "Weekend"}).json()
        path = f"{base}{collection['id']}/"
        self.assertEqual(self.client.post(base, {"name": "weekend"}).status_code, 400)
        self.assertEqual(self.client.put(f"{path}movies/{MOVIE}/").status_code, 204)
        data = self.client.get(path).json()
        self.assertEqual(data["results"][0]["movie_id"], MOVIE)
        activity = f"{API}/library/activity/{MOVIE}/"
        self.assertEqual(self.client.patch(activity, {"favorite": True, "watched": True}).status_code, 200)
        self.assertFalse(self.client.patch(activity, {"disliked": True}).json()["favorite"])
        self.client.patch(activity, {"explored": True})
        self.assertEqual(self.client.get(f"{API}/library/").json()["stats"]["recent"], 1)
        self.client.delete(f"{API}/library/history/")
        self.assertEqual(self.client.get(f"{API}/library/").json()["stats"]["recent"], 0)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(self.client.delete(path).status_code, 404)

    def test_catalog_search_filters_fuzzy_and_missing(self):
        url = f"{API}/movies/search/"
        self.assertEqual(self.client.get(url, {"q": "Interstelar"}).json()["results"][0]["movie_id"], MOVIE)
        data = self.client.get(url, {"genre": "Science Fiction", "year_min": 2000, "runtime_max": 120, "page_size": 5}).json()
        self.assertEqual(len(data["results"]), 5)
        self.assertTrue(all("Science Fiction" in row["genres"] and row["runtime"] <= 120 and row["year"] >= 2000
                            for row in data["results"]))
        self.assertEqual(self.client.get(url, {"year_min": 2010, "year_max": 2000}).status_code, 400)
        self.assertEqual(self.client.get(f"{API}/movies/999999999/").status_code, 404)

    def test_neighbors_and_personalization_have_explanations(self):
        rows = neighbors(MOVIE)
        self.assertTrue(rows)
        self.assertTrue(all(row["movie_id"] != MOVIE and 0 < row["score"] <= 1 and row["reasons"] for row in rows))
        self.client.force_authenticate(self.user)
        self.client.patch(f"{API}/users/me/preferences/", {"genres": ["Science Fiction"], "favorites": [MOVIE]})
        data = self.client.get(f"{API}/recommendations/personalized/").json()
        self.assertEqual(data["source"], "personalized")
        self.assertTrue(all(row["movie_id"] != MOVIE and row["reasons"] for row in data["results"]))
        self.client.delete(f"{API}/users/me/preferences/")
        self.assertEqual(self.client.get(f"{API}/recommendations/personalized/").json()["source"], "cold_start")

    @override_settings(GEMINI_API_KEY="test-only")
    @patch("api.concierge.requests.post")
    def test_chat_rejects_unexpected_model_output_and_grounds_fallback(self, post):
        post.return_value.json.return_value = {"candidates": [{"content": {"parts": [{"text":
            '{"action":"discover","movie_id":999999,"rating":10}'}]}}]}
        response = self.client.post(f"{API}/ai/chat/", {"message": "Recommend a movie like Interstellar but under two hours."})
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result["engine"], "catalog")
        self.assertTrue(result["movies"])
        self.assertTrue(all(row["movie_id"] in local_catalog() and row["runtime"] < 120 for row in result["movies"]))

    @override_settings(GEMINI_API_KEY="test-only")
    @patch("api.concierge.requests.post")
    def test_valid_model_output_is_retrieved_from_catalog(self, post):
        post.return_value.json.return_value = {"candidates": [{"content": {"parts": [{"text":
            '{"action":"discover","filters":{"genre":"Comedy","language":"hi"}}'}]}}]}
        response = self.client.post(f"{API}/ai/chat/", {"message": "Find a Hindi comedy"})
        self.assertEqual(response.json()["engine"], "gemini_catalog")
        self.assertTrue(response.json()["movies"])
        self.assertTrue(all(row["language"] == "hi" and "Comedy" in row["genres"] for row in response.json()["movies"]))

    @override_settings(TMDB_READ_TOKEN="test-only")
    @patch("api.providers.requests.get")
    def test_provider_timeout_falls_back_and_avoids_repeated_calls(self, get):
        import requests
        get.side_effect = requests.Timeout
        response = self.client.get(f"{API}/movies/trending/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["source"], "popular_snapshot")
        response = self.client.get(f"{API}/movies/{MOVIE}/")
        self.assertEqual(response.json()["movie_id"], MOVIE)
        self.assertEqual(get.call_count, 1)
