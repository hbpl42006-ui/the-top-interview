import os
import sys
from pathlib import Path
from datetime import timedelta
import dj_database_url
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables
load_dotenv(BASE_DIR / '.env')

TESTING = 'test' in sys.argv[1:2]

# Off unless switched on, so a server with a missing setting stays safe.
DEBUG = os.getenv('DEBUG', 'False').strip().lower() in ('true', '1')

# Signs logins and preview links. AUTH_SECRET is accepted because older servers only have that.
SECRET_KEY = os.getenv('SECRET_KEY') or os.getenv('AUTH_SECRET') or ''
if not SECRET_KEY:
    if not (DEBUG or TESTING):
        raise ImproperlyConfigured('Set SECRET_KEY in the environment.')
    SECRET_KEY = 'local-development-only-not-a-secret-key'

ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv('ALLOWED_HOSTS', 'api.thetopinterview.com,localhost,127.0.0.1').split(',')
    if host.strip()
]

# nginx ends HTTPS and passes the original scheme on; Django needs both to accept its own login form.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
CSRF_TRUSTED_ORIGINS = [f'https://{host}' for host in ALLOWED_HOSTS if host not in ('*', 'localhost', '127.0.0.1')]
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG

# Application definition
INSTALLED_APPS = [
    'accounts.django_admin.SuperAdminConfig',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
    # Third-party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'django_filters',
    'corsheaders',
    'cloudinary',

    # Local apps
    'accounts',
    'core',
    'news',
    'media_content',
    'submissions',
    'marketing',
    'cms',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'config.write_pause.WritePauseMiddleware',
    'accounts.django_admin.DjangoAdminGate',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Database
if TESTING:
    # Tests never touch the database from .env, which may be a live one.
    DATABASES = {'default': dj_database_url.parse(os.getenv('TEST_DATABASE_URL') or 'sqlite://:memory:')}
else:
    DATABASES = {
        'default': dj_database_url.config(
            default=os.getenv('DATABASE_URL', f'sqlite:///{BASE_DIR}/db.sqlite3'),
            conn_max_age=600,
            conn_health_checks=True,
        )
    }

# Shared by all server processes, so rate limits hold across them.
CACHES = {
    'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'} if TESTING else {
        'BACKEND': 'django.core.cache.backends.filebased.FileBasedCache',
        'LOCATION': os.getenv('CACHE_DIR') or BASE_DIR / '.cache',
        'OPTIONS': {'MAX_ENTRIES': 10000},
    }
}

# While this file exists, saves and forms are stopped (see config/write_pause.py).
WRITE_PAUSE_FILE = os.getenv('WRITE_PAUSE_FILE') or BASE_DIR / '.write-pause'

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Use custom bcrypt hasher for compatibility with existing NextAuth passwords
PASSWORD_HASHERS = [
    'accounts.hashers.CustomBcryptHasher',
    'django.contrib.auth.hashers.PBKDF2PasswordHasher',
]

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# Django's own admin closes after 30 minutes without activity too.
SESSION_COOKIE_AGE = 30 * 60
SESSION_SAVE_EVERY_REQUEST = True

AUTHENTICATION_BACKENDS = [
    'accounts.backends.NextAuthBackend',
    'django.contrib.auth.backends.ModelBackend',
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Files readers send. Never put this folder inside a web root or in git.
PRIVATE_MEDIA_ROOT = os.getenv('PRIVATE_MEDIA_ROOT') or BASE_DIR / 'private_media'
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'},
    'private': {'BACKEND': 'django.core.files.storage.InMemoryStorage'} if TESTING else {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
        'OPTIONS': {'location': PRIVATE_MEDIA_ROOT, 'file_permissions_mode': 0o600, 'directory_permissions_mode': 0o700},
    },
}

# Email to people who sent news. Without EMAIL_HOST, editors get a ready WhatsApp message instead.
EMAIL_HOST = os.getenv('EMAIL_HOST', '')
EMAIL_PORT = int(os.getenv('EMAIL_PORT') or 587)
EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
EMAIL_USE_TLS = EMAIL_PORT == 587
EMAIL_USE_SSL = EMAIL_PORT == 465
EMAIL_TIMEOUT = 10
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL') or EMAIL_HOST_USER or 'no-reply@thetopinterview.com'
SITE_URL = (os.getenv('SITE_URL') or 'https://thetopinterview.com').rstrip('/')

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# CORS
CORS_ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        'CORS_ALLOWED_ORIGINS',
        'http://localhost:3000,https://thetopinterview.com,https://www.thetopinterview.com',
    ).split(',')
    if origin.strip()
]
CORS_ALLOW_CREDENTIALS = True

# Django REST Framework
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_FILTER_BACKENDS': (
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ),
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_THROTTLE_RATES': {
        'public_form': '20/hour',
        'comment': '10/hour',
        'contact': '10/hour',
        'newsletter': '10/hour',
        'submission': '10/hour',
        'track': '120/minute',
        'login': '10/minute',
        'login_address': '30/minute',
    },
}

# SimpleJWT
SIMPLE_JWT = {
    # The website signs people out after 30 minutes without activity (src/auth.config.ts). The refresh token
    # lives a little longer than that, because it is only renewed when the 10 minute access token runs out.
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=10),
    'REFRESH_TOKEN_LIFETIME': timedelta(minutes=40),
    # Changing a password signs out every other device.
    'CHECK_REVOKE_TOKEN': True,
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'AUTH_TOKEN_CLASSES': ('rest_framework_simplejwt.tokens.AccessToken',),
}

# Cloudinary Setup
import cloudinary
import cloudinary.uploader
import cloudinary.api

cloudinary.config(
    cloud_name=os.getenv('CLOUDINARY_CLOUD_NAME'),
    api_key=os.getenv('CLOUDINARY_API_KEY'),
    api_secret=os.getenv('CLOUDINARY_API_SECRET'),
    secure=True,
)
