import os

from django.apps import AppConfig
from django.conf import settings
from django.core.checks import Warning, register


@register(deploy=True)
def check_proxy_secret(app_configs, **kwargs):
    if settings.DEBUG or os.getenv('PROXY_SHARED_SECRET'):
        return []
    return [Warning(
        'PROXY_SHARED_SECRET is not set.',
        hint='Without it, all readers who send a form through the website share one rate limit. Use the same value here and on Vercel.',
        id='cms.W001',
    )]


class CmsConfig(AppConfig):
    name = 'cms'
