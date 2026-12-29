from datetime import timedelta

from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import User
from cms.models import Content
from core.models import Category, City, State
from news.models import Reporter


class CmsTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.users = {
            role: User.objects.create(name=role.title(), email=f'{role.lower()}@example.com', role=role)
            for role in ('SUPER_ADMIN', 'ADMIN', 'EDITOR', 'REPORTER', 'VIEWER', 'USER', 'MODERATOR')
        }
        cls.other_reporter_user = User.objects.create(name='Other', email='other@example.com', role='REPORTER')
        cls.category = Category.objects.create(name='Politics', slug='politics')
        cls.state = State.objects.create(name='Uttar Pradesh', slug='uttar-pradesh')
        cls.city = City.objects.create(name='Kushinagar', slug='kushinagar', state=cls.state)
        cls.reporter = Reporter.objects.create(slug='asha', name='Asha', designation='Reporter', bio='', photo='', user=cls.users['REPORTER'])
        cls.other_reporter = Reporter.objects.create(slug='ravi', name='Ravi', designation='Reporter', bio='', photo='', user=cls.other_reporter_user)

    def setUp(self):
        cache.clear()  # rate limits

    def as_role(self, role):
        self.client.force_authenticate(self.users[role] if role else None)
        return self.client

    def make(self, slug='story', **fields):
        """A complete story. It is a draft unless a status is given."""
        values = {
            'type': 'NEWS', 'title': 'किसानों की फसल बर्बाद', 'excerpt': 'A short summary of the story.', 'body': '<p>Story text</p>',
            'image': 'https://res.cloudinary.com/x/a.webp', 'imageAlt': 'A field', 'category': self.category, 'reporter': self.reporter,
        }
        values.update(fields)
        if values.get('status') == 'PUBLISHED':
            values.setdefault('publishedAt', timezone.now() - timedelta(hours=1))
        return Content.objects.create(slug=slug, **values)
