"""Locks an account after repeated wrong passwords and tells the Super Admins."""
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from .hashers import CustomBcryptHasher
from .models import Notification, User, UserRole

LOCK_AFTER = 5
LOCK_TIME = timedelta(minutes=15)


def is_locked(user):
    return bool(user.lockedUntil and user.lockedUntil > timezone.now())


def password_matches(user, password):
    if not user.password:
        return False
    if user.password.startswith('$2'):  # old accounts hold a plain bcrypt hash without Django's prefix
        return CustomBcryptHasher().verify(password, user.password)
    return user.check_password(password)


def record_failure(user):
    with transaction.atomic():
        row = User.objects.select_for_update().get(pk=user.pk)
        row.failedLogins += 1
        locked = row.failedLogins >= LOCK_AFTER
        if locked:
            row.failedLogins = 0
            row.lockedUntil = timezone.now() + LOCK_TIME
        row.save(update_fields=['failedLogins', 'lockedUntil'])
    if locked:
        from cms.services import log
        log(row, 'was locked out', row, title='', detail=f'After {LOCK_AFTER} wrong passwords')
        notify_super_admins(row)


def record_success(user):
    from cms.services import log
    if user.failedLogins or user.lockedUntil:
        unlock(user)
    log(user, 'signed in', user, title='')


def unlock(user):
    user.failedLogins, user.lockedUntil = 0, None
    user.save(update_fields=['failedLogins', 'lockedUntil'])


def notify_super_admins(user):
    if user.role == UserRole.USER:
        return
    title = f'Account locked: {user.email}'[:255]
    body = f'{LOCK_AFTER} wrong passwords in a row. It opens again by itself after 15 minutes. If this was not the person, ask them to change the password.'
    # One unread notice per account is enough, however long someone keeps guessing.
    admins = [
        admin for admin in User.objects.filter(role=UserRole.SUPER_ADMIN, is_active=True)
        if not Notification.objects.filter(user=admin, title=title, read=False).exists()
    ]
    Notification.objects.bulk_create(Notification(user=admin, title=title, body=body) for admin in admins)
    if settings.EMAIL_HOST and admins:
        send_mail(title, body, None, [admin.email for admin in admins], fail_silently=True)
