import os
from datetime import timedelta
from pathlib import Path
from secrets import token_urlsafe

import environ
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
env = environ.Env()
DEBUG = env.bool("DJANGO_DEBUG", default=False)
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or (token_urlsafe(48) if DEBUG else "")
if not SECRET_KEY or (not DEBUG and len(SECRET_KEY) < 50):
    raise ImproperlyConfigured("Set a unique DJANGO_SECRET_KEY of at least 50 characters.")

def csv_env(key, default=""):
    return [value.strip() for value in os.getenv(key, default).split(",") if value.strip()]

local_origins = "http://localhost:5173,http://127.0.0.1:5173" if DEBUG else ""
ALLOWED_HOSTS = csv_env("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1" if DEBUG else "")
if "*" in ALLOWED_HOSTS or (not DEBUG and not ALLOWED_HOSTS):
    raise ImproperlyConfigured("Set explicit DJANGO_ALLOWED_HOSTS.")
CORS_ALLOWED_ORIGINS = csv_env("DJANGO_CORS_ORIGINS", local_origins)
CSRF_FAILURE_VIEW = "api.auth.csrf_failure"
CSRF_TRUSTED_ORIGINS = csv_env("DJANGO_CSRF_TRUSTED_ORIGINS", local_origins)
CORS_ALLOW_CREDENTIALS = True
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
TMDB_READ_TOKEN = os.getenv("TMDB_READ_TOKEN", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "corsheaders", "rest_framework", "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular", "api",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "core.urls"
WSGI_APPLICATION = "core.wsgi.application"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request", "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
    ]},
}]
DATABASES = {"default": env.db_url("DATABASE_URL")} if os.getenv("DATABASE_URL") else {
    "default": {"ENGINE": "django.db.backends.sqlite3", "NAME": Path(os.getenv("DJANGO_SQLITE_PATH") or BASE_DIR / "db.sqlite3")}
}
CACHES = {"default": env.cache_url("CACHE_URL")} if os.getenv("CACHE_URL") else {
    "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "cinesense"}
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"django.contrib.auth.password_validation.{name}"}
    for name in ("UserAttributeSimilarityValidator", "MinimumLengthValidator",
                 "CommonPasswordValidator", "NumericPasswordValidator")
]
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_TZ = True
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_SAMESITE = CSRF_COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "Lax")
if SESSION_COOKIE_SAMESITE not in {"Lax", "Strict", "None"} or (DEBUG and SESSION_COOKIE_SAMESITE == "None"):
    raise ImproperlyConfigured("Set COOKIE_SAMESITE to Lax or Strict, or None over HTTPS.")
SECURE_SSL_REDIRECT = not DEBUG
SECURE_HSTS_SECONDS = 31536000 if not DEBUG else 0
if env.bool("DJANGO_TRUST_HTTPS_PROXY", default=False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
DATA_UPLOAD_MAX_MEMORY_SIZE = 64 * 1024
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework_simplejwt.authentication.JWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_RATES": {"auth": "20/min", "ai": "12/min", "catalog": "120/min"},
    "NUM_PROXIES": env.int("DJANGO_NUM_PROXIES", default=0),
    "EXCEPTION_HANDLER": "api.errors.api_exception_handler",
}
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=10),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
}
SPECTACULAR_SETTINGS = {"TITLE": "CineSense API", "VERSION": "2.0.0",
                        "SERVE_INCLUDE_SCHEMA": False, "SCHEMA_PATH_PREFIX": "/api/v1/",
                        "ENUM_NAME_OVERRIDES": {"CinemaMood": "api.catalog.MOOD_VALUES"},
                        "PREPROCESSING_HOOKS": ["api.schema.versioned_endpoints"]}
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"service": {"format": "level=%(levelname)s service=%(name)s %(message)s"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "service"}},
    "loggers": {"api": {"handlers": ["console"], "level": "INFO", "propagate": False}},
}
