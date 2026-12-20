import hashlib
import logging

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_protect
from drf_spectacular.utils import extend_schema
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2.id_token import verify_oauth2_token
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, throttle_classes
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from .models import UserProfile
from .serializers import GoogleSerializer, LoginSerializer, RegistrationSerializer

User = get_user_model()
logger = logging.getLogger(__name__)
COOKIE = "cinesense_refresh"
COOKIE_PATH = "/api/v1/session/"


class AuthenticationThrottle(ScopedRateThrottle):
    def allow_request(self, request, view):
        view.throttle_scope = "auth"
        return super().allow_request(request, view)


class GoogleTransport(Request):
    def __call__(self, url, method="GET", body=None, headers=None, timeout=5, **kwargs):
        return super().__call__(url, method, body, headers, timeout=5, **kwargs)


class AuthenticationFailed(APIException):
    status_code = 401


def csrf_failure(request, reason=""):
    return JsonResponse({"detail": "Session verification failed. Reload the page and try again."}, status=403)


class ProviderUnavailable(APIException):
    status_code = 503
    default_detail = "Google sign-in is temporarily unavailable."


class AccountConflict(APIException):
    status_code = 409
    default_detail = "This email is linked to a legacy account. Contact the site administrator for verified account recovery."


def display_name(user):
    return user.first_name or (user.username if "@" not in user.username else "CineSense member")


def account_data(user):
    return {"id": user.pk, "username": user.username, "display_name": display_name(user), "email": user.email}


def register_account(request):
    form = RegistrationSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    try:
        with transaction.atomic():
            user = User.objects.create_user(**form.validated_data)
            UserProfile.objects.create(user=user)
    except IntegrityError:
        return Response({"detail": "This username is taken."}, status=status.HTTP_409_CONFLICT)
    return Response({"detail": "Account created."}, status=status.HTTP_201_CREATED)


def password_user(request):
    form = LoginSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    name = form.validated_data["username"]
    variants = list(User.objects.filter(username__iexact=name).values_list("username", flat=True)[:2])
    canonical = variants[0] if len(variants) == 1 else name
    user = authenticate(request, username=canonical, password=form.validated_data["password"])
    if not user or not user.is_active:
        raise AuthenticationFailed("Invalid username or password.")
    return user


def google_user(request):
    form = GoogleSerializer(data=request.data)
    form.is_valid(raise_exception=True)
    if not settings.GOOGLE_CLIENT_ID:
        raise ProviderUnavailable()
    try:
        transport = GoogleTransport()
        with transport.session:
            claims = verify_oauth2_token(form.validated_data["token"], transport, settings.GOOGLE_CLIENT_ID)
    except ValueError:
        raise AuthenticationFailed("Google could not verify this sign-in.") from None
    except GoogleAuthError:
        logger.warning("event=google_verification_unavailable")
        raise ProviderUnavailable() from None
    subject = claims.get("sub")
    email = claims.get("email")
    if (not isinstance(subject, str) or not 1 <= len(subject) <= 255 or not isinstance(email, str)
            or len(email) > 254 or claims.get("email_verified") is not True):
        raise AuthenticationFailed("Google did not provide a verified account.")
    profile = UserProfile.objects.select_related("user").filter(google_subject=subject).first()
    if profile:
        if not profile.user.is_active:
            raise AuthenticationFailed("This account is unavailable.")
        return profile.user
    if User.objects.filter(email__iexact=email).exists():
        raise AccountConflict()
    try:
        with transaction.atomic():
            user = User.objects.create_user(username=f"google_{hashlib.sha256(subject.encode()).hexdigest()}",
                                            email=email, first_name=str(claims.get("given_name") or "")[:150])
            UserProfile.objects.create(user=user, google_subject=subject)
            return user
    except IntegrityError:
        profile = UserProfile.objects.select_related("user").filter(google_subject=subject, user__is_active=True).first()
        if profile:
            return profile.user
        raise AccountConflict() from None


def session_response(data, refresh):
    response = Response(data)
    response["Cache-Control"] = "no-store"
    response.set_cookie(COOKIE, refresh, httponly=True, secure=not settings.DEBUG,
                        samesite=settings.SESSION_COOKIE_SAMESITE, path=COOKIE_PATH,
                        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()))
    return response


def sign_in(user, legacy=False):
    refresh = RefreshToken.for_user(user)
    data = {"access": str(refresh.access_token), **account_data(user)}
    return Response({**data, "refresh": str(refresh)}) if legacy else session_response(data, str(refresh))


@extend_schema(request=RegistrationSerializer, responses={201: dict})
@api_view(["POST"])
@authentication_classes([])
@throttle_classes([AuthenticationThrottle])
def register(request):
    return register_account(request)


@extend_schema(responses=dict)
@api_view(["GET"])
@authentication_classes([])
def csrf(request):
    response = Response({"csrf_token": get_token(request)})
    response["Cache-Control"] = "no-store"
    return response


@extend_schema(request=LoginSerializer, responses=dict)
@api_view(["POST"])
@authentication_classes([])
@throttle_classes([AuthenticationThrottle])
@csrf_protect
def login(request):
    return sign_in(password_user(request))


@extend_schema(request=GoogleSerializer, responses=dict)
@api_view(["POST"])
@authentication_classes([])
@throttle_classes([AuthenticationThrottle])
@csrf_protect
def google(request):
    return sign_in(google_user(request))


@extend_schema(request=None, responses=dict)
@api_view(["POST"])
@authentication_classes([])
@throttle_classes([AuthenticationThrottle])
@csrf_protect
def refresh(request):
    cookie = request.COOKIES.get(COOKIE)
    if not cookie:
        raise AuthenticationFailed("Sign in to start a session.")
    serializer = TokenRefreshSerializer(data={"refresh": cookie})
    try:
        token = RefreshToken(cookie)
        with transaction.atomic():
            OutstandingToken.objects.select_for_update().filter(jti=token["jti"]).first()
            serializer.is_valid(raise_exception=True)
    except TokenError:
        raise AuthenticationFailed("Session expired. Please sign in again.") from None
    return session_response(
        {"access": serializer.validated_data["access"], "user_id": int(token["user_id"])},
        serializer.validated_data["refresh"],
    )


@extend_schema(request=None, responses={204: None})
@api_view(["POST"])
@authentication_classes([])
@csrf_protect
def logout(request):
    cookie = request.COOKIES.get(COOKIE)
    if cookie:
        try:
            RefreshToken(cookie).blacklist()
        except TokenError:
            pass
    response = Response(status=204)
    response.delete_cookie(COOKIE, path=COOKIE_PATH, samesite=settings.SESSION_COOKIE_SAMESITE)
    return response


@extend_schema(exclude=True)
@api_view(["POST"])
@authentication_classes([])
@throttle_classes([AuthenticationThrottle])
def legacy_login(request):
    return sign_in(password_user(request), legacy=True)


@extend_schema(exclude=True)
@api_view(["POST"])
@authentication_classes([])
@throttle_classes([AuthenticationThrottle])
def legacy_google(request):
    return sign_in(google_user(request), legacy=True)
