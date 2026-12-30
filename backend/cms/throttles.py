import hashlib
import hmac
import ipaddress
import os

from rest_framework.throttling import SimpleRateThrottle


def from_our_website(request):
    """True when our own website server sent this request (it knows the shared secret)."""
    secret = os.getenv('PROXY_SHARED_SECRET', '')
    return bool(secret) and hmac.compare_digest(secret.encode(), request.META.get('HTTP_X_PROXY_SECRET', '').encode())


def client_ip(request):
    """
    The visitor's address. The website's server calls this API on the visitor's
    behalf, so it passes the address along together with a shared secret.
    """
    if from_our_website(request):
        forwarded = request.META.get('HTTP_X_CLIENT_IP', '')
        try:
            return str(ipaddress.ip_address(forwarded))
        except ValueError:
            pass
    remote = request.META.get('REMOTE_ADDR', '')
    chain = [part.strip() for part in request.META.get('HTTP_X_FORWARDED_FOR', '').split(',') if part.strip()]
    # Only the address our own nginx added (the last one) can be trusted.
    return chain[-1] if chain and remote in ('127.0.0.1', '::1', '') else remote


class PublicFormThrottle(SimpleRateThrottle):
    """Limits POST requests from one visitor. Each view names its own `throttle_scope`."""
    scope = 'public_form'

    def allow_request(self, request, view):
        if request.method != 'POST':
            return True
        self.scope = getattr(view, 'throttle_scope', None) or 'public_form'
        self.rate = self.get_rate()
        self.num_requests, self.duration = self.parse_rate(self.rate)
        return super().allow_request(request, view)

    def get_cache_key(self, request, view):
        # Store a hash, never the address itself.
        ident = hashlib.sha256(client_ip(request).encode()).hexdigest()[:32]
        return self.cache_format % {'scope': self.scope, 'ident': ident}


class LoginThrottle(SimpleRateThrottle):
    """Slows down password guessing against one account."""
    scope = 'login'

    def get_cache_key(self, request, view):
        email = str(request.data.get('email', '')).strip().lower()
        return self.cache_format % {'scope': self.scope, 'ident': hashlib.sha256(email.encode()).hexdigest()[:32]}


class LoginAddressThrottle(SimpleRateThrottle):
    """Slows down one visitor who tries many different accounts."""
    scope = 'login_address'

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': hashlib.sha256(client_ip(request).encode()).hexdigest()[:32]}
