import tempfile
from io import StringIO
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.test import override_settings
from rest_framework_simplejwt.tokens import AccessToken

from cms.models import AuditLog, Content
from cms.tests.base import CmsTestCase
from submissions.models import ContactSubmission

CONTACT = '/api/submissions/contact/'
STORIES = '/api/cms/content/'
MESSAGE = {'name': 'Asha', 'email': 'a@example.com', 'department': 'General', 'message': 'Hello, this is a test message.'}


class WritePauseTests(CmsTestCase):
    def setUp(self):
        super().setUp()
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.file = Path(folder.name) / 'pause'
        setting = override_settings(WRITE_PAUSE_FILE=self.file)
        setting.enable()
        self.addCleanup(setting.disable)
        for role in ('SUPER_ADMIN', 'EDITOR'):
            self.users[role].set_password('a-long-test-password')
            self.users[role].save()

    def pause(self, *args):
        call_command('write_pause', *args, stdout=StringIO())

    def token(self, role):
        return {'HTTP_AUTHORIZATION': f'Bearer {AccessToken.for_user(self.users[role])}'}

    def login(self, email='super_admin@example.com'):
        return self.client.post('/api/auth/login/', {'email': email, 'password': 'a-long-test-password'}, format='json').status_code

    def story(self, role):
        return self.client.post(STORIES, {'type': 'NEWS', 'title': 'Test'}, format='json', **self.token(role)).status_code

    def test_nothing_is_blocked_without_the_file(self):
        self.assertEqual((self.login(), self.story('SUPER_ADMIN')), (200, 201))
        self.assertEqual(self.client.post(CONTACT, MESSAGE, format='json').status_code, 201)

    def test_closed_stops_every_write_but_not_reading(self):
        self.make('live', status='PUBLISHED')
        self.pause('close')
        self.assertEqual((self.login(), self.story('SUPER_ADMIN')), (503, 503))
        for path in (CONTACT, '/api/submissions/news-tips/', '/api/submissions/newsletter/', '/api/submissions/replies/', '/api/news/comments/', '/api/core/track/'):
            answer = self.client.post(path, MESSAGE, format='json')
            self.assertEqual((answer.status_code, 'short update' in answer.json()['detail']), (503, True), path)
        # Opening the panels can also save something, so they are shut completely.
        for path in ('/api/cms/dashboard/', '/api/staff/dashboard/'):
            self.assertEqual(self.client.get(path, **self.token('SUPER_ADMIN')).status_code, 503)
        self.assertEqual(self.client.get('/api/news/articles/live/').status_code, 200)
        self.assertEqual((ContactSubmission.objects.count(), AuditLog.objects.count(), Content.objects.count()), (0, 0, 1))

    def test_only_test_accounts_get_in_while_testing(self):
        self.pause('test', '--emails', 'Super_Admin@example.com')
        self.assertEqual((self.login(), self.story('SUPER_ADMIN')), (200, 201))
        self.assertEqual((self.login('editor@example.com'), self.story('EDITOR')), (503, 503))
        self.assertEqual(self.client.get('/api/staff/dashboard/').status_code, 503)
        self.assertEqual(self.client.post(CONTACT, MESSAGE, format='json').status_code, 503)

    def test_forms_open_and_close_on_their_own(self):
        self.pause('test', '--emails', 'super_admin@example.com', '--forms')
        self.assertEqual(self.client.post(CONTACT, MESSAGE, format='json').status_code, 201)
        self.assertEqual(self.story('EDITOR'), 503)
        self.pause('test', '--emails', 'super_admin@example.com')
        self.assertEqual(self.client.post(CONTACT, MESSAGE, format='json').status_code, 503)
        self.pause('open')
        self.assertEqual(self.client.post(CONTACT, MESSAGE, format='json').status_code, 201)

    def test_a_damaged_file_means_closed(self):
        self.file.write_text('{"mode": "tes')
        self.assertEqual(self.login(), 503)

    def test_the_website_in_a_browser_can_read_the_message(self):
        self.pause('close')
        origin = settings.CORS_ALLOWED_ORIGINS[0]
        answer = self.client.post(CONTACT, MESSAGE, format='json', HTTP_ORIGIN=origin)
        self.assertEqual((answer.status_code, answer['Access-Control-Allow-Origin']), (503, origin))
