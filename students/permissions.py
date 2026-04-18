from django.conf import settings
from rest_framework.permissions import BasePermission, SAFE_METHODS


class SchoolDataWritePermission(BasePermission):
    """
    Read requests are public.
    Write requests can be locked down in production with:
    - EDUPREDICT_REQUIRE_AUTH_FOR_WRITE=true
    - staff user session authentication
    """

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True

        require_auth = getattr(
            settings,
            "EDUPREDICT_REQUIRE_AUTH_FOR_WRITE",
            not settings.DEBUG,
        )
        if not require_auth:
            return True

        user = request.user
        return bool(user and user.is_authenticated and user.is_staff)
