from django.contrib.auth import get_user_model
from django.contrib.auth.backends import ModelBackend
from django.core.exceptions import PermissionDenied

from . import security


class NextAuthBackend(ModelBackend):
    """Checks passwords for the website login and for Django admin, and counts wrong ones."""

    def authenticate(self, request, username=None, password=None, **kwargs):
        UserModel = get_user_model()
        if username is None:
            username = kwargs.get(UserModel.USERNAME_FIELD)
        if username is None or password is None:
            return None
        try:
            user = UserModel.objects.get(**{UserModel.USERNAME_FIELD: username})
        except UserModel.DoesNotExist:
            # Run the default password hasher once to reduce the timing difference
            UserModel().set_password(password)
            return None

        right = security.password_matches(user, password)
        # PermissionDenied also stops the next backend, so nothing is tried twice. The answer is the
        # same for a wrong password and a locked account: it must not tell a stranger which one it was.
        if security.is_locked(user):
            raise PermissionDenied
        if not right:
            if user.password:
                security.record_failure(user)
            raise PermissionDenied
        return user
