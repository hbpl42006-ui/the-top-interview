"""Django's own admin at /admin/ on the API. Only for a Super Admin, and only from allowed addresses."""
import ipaddress
import os

from django.contrib.admin import AdminSite
from django.contrib.admin.apps import AdminConfig
from django.http import HttpResponseNotFound


class SuperAdminSite(AdminSite):
    site_header = 'The Top Interview database'

    def has_permission(self, request):
        user = request.user
        return bool(user.is_active and user.is_staff and getattr(user, 'role', '') == 'SUPER_ADMIN' and not user.mustChangePassword)


class SuperAdminConfig(AdminConfig):
    default_site = 'accounts.django_admin.SuperAdminSite'


def address_allowed(address):
    networks = [part.strip() for part in os.getenv('DJANGO_ADMIN_ALLOWED_IPS', '').split(',') if part.strip()]
    try:
        return any(ipaddress.ip_address(address) in ipaddress.ip_network(network, strict=False) for network in networks)
    except ValueError:
        return False


class DjangoAdminGate:
    """Hides /admin/ from every address that is not in DJANGO_ADMIN_ALLOWED_IPS. Empty means nobody."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        from cms.throttles import client_ip
        if request.path.startswith('/admin') and not address_allowed(client_ip(request)):
            return HttpResponseNotFound('Not found.', content_type='text/plain')
        return self.get_response(request)
