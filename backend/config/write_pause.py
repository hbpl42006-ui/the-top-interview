"""
Stops saves and forms while the database is being moved. Readers can still read the website.

The state is a small file, so it reaches every server process at once and needs no restart:
  no file    everything works
  closed     nobody can save, sign in or send a form, and the panels are shut
  testing    only the listed accounts can use the panels; forms work only when `forms` is on
Change it with: python manage.py write_pause
"""
import json
import os

from django.conf import settings
from django.http import JsonResponse

MESSAGE = 'We are doing a short update. Please try again in about 30 minutes.'
SAFE_METHODS = ('GET', 'HEAD', 'OPTIONS')
PANELS = ('/api/cms/', '/api/staff/', '/admin/')
LOGIN = '/api/auth/login/'
REFRESH = '/api/auth/refresh/'  # only signs a new token, nothing is saved
FORMS = (
    '/api/submissions/news-tips/', '/api/submissions/replies/', '/api/submissions/contact/', '/api/submissions/newsletter/',
    '/api/news/comments/',
)
CLOSED = {'mode': 'closed', 'emails': [], 'forms': False}


def read_state():
    """None when nothing is paused. A file that cannot be understood counts as closed."""
    try:
        with open(settings.WRITE_PAUSE_FILE, encoding='utf-8') as file:
            state = json.load(file)
        if state['mode'] == 'testing':
            return {'mode': 'testing', 'emails': [str(email).lower() for email in state['emails']], 'forms': state['forms'] is True}
    except FileNotFoundError:
        return None
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return CLOSED


def write_state(state):
    path = str(settings.WRITE_PAUSE_FILE)
    if state is None:
        if os.path.exists(path):
            os.remove(path)
        return
    # Replaced in one step, so no request ever sees half a file.
    with open(f'{path}.new', 'w', encoding='utf-8') as file:
        json.dump(state, file)
    os.replace(f'{path}.new', path)


def signed_in_email(request):
    from rest_framework_simplejwt.authentication import JWTAuthentication
    try:
        result = JWTAuthentication().authenticate(request)
    except Exception:  # an old or broken token is simply not a test account
        return ''
    return result[0].email.lower() if result else ''


def login_email(request):
    try:
        return str(json.loads(request.body)['email']).lower()
    except Exception:
        return ''


def allowed(request, state):
    path = request.path
    if request.method == 'OPTIONS' or path == REFRESH:
        return True
    testing = state['mode'] == 'testing'
    if path.startswith(PANELS):
        return testing and signed_in_email(request) in state['emails']
    if request.method in SAFE_METHODS:
        return True
    if path == LOGIN:
        return testing and login_email(request) in state['emails']
    return testing and state['forms'] and path in FORMS


class WritePauseMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        state = read_state()
        if state and not allowed(request, state):
            return JsonResponse({'detail': MESSAGE}, status=503, headers={'Retry-After': '1800', 'Cache-Control': 'no-store'})
        return self.get_response(request)
