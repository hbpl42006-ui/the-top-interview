from datetime import timedelta
from importlib import import_module
from unittest.mock import patch

from django.apps import apps
from django.contrib.auth.models import Group
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from cms.models import AuditLog

from .models import Notification, User
from .security import password_matches

PASSWORD = 'Kushinagar-2026'


class AccountTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user('boss@example.com', 'Boss', PASSWORD, role='SUPER_ADMIN')
        self.reporter = User.objects.create_user('asha@example.com', 'Asha', PASSWORD, role='REPORTER')

    def sign_in(self, password=PASSWORD, email='asha@example.com'):
        return self.client.post('/api/auth/login/', {'email': email, 'password': password}, format='json')

    def use(self, response):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")


class LoginTests(AccountTestCase):
    def test_a_login_is_logged(self):
        self.assertEqual(self.sign_in().status_code, 200)
        self.assertEqual(AuditLog.objects.values_list('userName', 'action').get(), ('Asha', 'signed in'))

    @override_settings(EMAIL_HOST='mail.example.com')
    def test_the_account_locks_after_five_wrong_passwords(self):
        answers = [self.sign_in('wrong-password') for _ in range(5)]
        self.assertEqual({a.status_code for a in answers}, {401})
        locked = self.sign_in()
        self.assertEqual((locked.status_code, locked.data), (401, answers[0].data))
        self.assertEqual(Notification.objects.get().user, self.admin)
        self.assertEqual([message.to for message in mail.outbox], [['boss@example.com']])
        self.assertTrue(AuditLog.objects.filter(action='was locked out').exists())
        User.objects.filter(pk=self.reporter.pk).update(lockedUntil=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.sign_in().status_code, 200)

    def test_a_right_password_starts_the_count_again(self):
        for _ in range(2):
            for _ in range(4):
                self.sign_in('wrong-password')
            cache.clear()
            self.assertEqual(self.sign_in().status_code, 200)

    def test_the_rate_limit_stops_guessing(self):
        codes = [self.sign_in('wrong-password', email='nobody@example.com').status_code for _ in range(12)]
        self.assertEqual((codes[0], codes[-1]), (401, 429))
        cache.clear()
        codes = [self.sign_in('wrong-password', email=f'n{number}@example.com').status_code for number in range(32)]
        self.assertEqual((codes[0], codes[-1]), (401, 429))

    def test_a_super_admin_unlocks_an_account(self):
        for _ in range(5):
            self.sign_in('wrong-password')
        self.client.force_authenticate(self.admin)
        alerts = self.client.get('/api/cms/alerts/').data
        self.assertEqual((len(alerts['notices']), alerts['locked'][0]['id']), (1, self.reporter.pk))
        self.assertEqual(self.client.post(f'/api/cms/users/{self.reporter.pk}/unlock/').status_code, 200)
        self.client.post('/api/cms/alerts/')
        self.assertEqual({key: list(rows) for key, rows in self.client.get('/api/cms/alerts/').data.items()}, {'notices': [], 'locked': []})
        self.client.force_authenticate(None)
        self.assertEqual(self.sign_in().status_code, 200)

    def test_passwords_are_stored_as_hashes(self):
        self.assertNotIn(PASSWORD, self.reporter.password)
        self.assertTrue(password_matches(self.reporter, PASSWORD))


class PasswordTests(AccountTestCase):
    def test_a_new_person_must_choose_a_password_first(self):
        self.client.force_authenticate(self.admin)
        body = {'name': 'Ravi', 'email': 'ravi@example.com', 'role': 'REPORTER', 'password': PASSWORD}
        self.assertEqual(self.client.post('/api/cms/users/', body, format='json').status_code, 201)
        self.client.force_authenticate(None)
        self.use(self.sign_in(email='ravi@example.com'))
        self.assertTrue(self.client.get('/api/staff/me/').data['mustChangePassword'])
        self.assertEqual(self.client.get('/api/staff/content/').status_code, 403)
        self.assertEqual(self.client.post('/api/staff/media/ticket/').status_code, 403)
        change = lambda current, new: self.client.post('/api/staff/password/', {'current': current, 'new': new}, format='json').status_code
        self.assertEqual([change('wrong', 'Deoria-Road-77'), change(PASSWORD, '12345678'), change(PASSWORD, PASSWORD)], [400, 400, 400])
        self.assertEqual(change(PASSWORD, 'Deoria-Road-77'), 204)
        # The old login stops working on every device.
        self.assertEqual(self.client.get('/api/staff/content/').status_code, 401)
        self.client.credentials()
        self.use(self.sign_in('Deoria-Road-77', 'ravi@example.com'))
        self.assertEqual(self.client.get('/api/staff/content/').status_code, 200)

    def test_a_reset_by_someone_else_is_temporary(self):
        self.client.force_authenticate(self.admin)
        for person, expected in ((self.reporter, True), (self.admin, False)):
            self.client.patch(f'/api/cms/users/{person.pk}/', {'password': 'Deoria-Road-77'}, format='json')
            person.refresh_from_db()
            self.assertEqual(person.mustChangePassword, expected)

    def test_a_person_changes_only_their_own_name(self):
        self.client.force_authenticate(self.reporter)
        self.client.patch('/api/staff/profile/', {'name': 'Asha Devi', 'role': 'SUPER_ADMIN', 'email': 'x@example.com'}, format='json')
        self.reporter.refresh_from_db()
        self.assertEqual((self.reporter.name, self.reporter.role, self.reporter.email), ('Asha Devi', 'REPORTER', 'asha@example.com'))


class GroupTests(AccountTestCase):
    def groups(self, user):
        return sorted(user.groups.values_list('name', flat=True))

    def test_the_group_follows_the_role(self):
        self.assertEqual((self.groups(self.admin), self.groups(self.reporter)), (['Super Admin'], ['Reporter']))
        self.reporter.groups.add(Group.objects.create(name='Photo desk'))
        self.reporter.role = 'EDITOR'
        self.reporter.save()
        self.assertEqual(self.groups(self.reporter), ['Editor', 'Photo desk'])
        self.reporter.role = 'VIEWER'
        self.reporter.save(update_fields=['role'])
        self.assertEqual(self.groups(self.reporter), ['Photo desk'])

    def test_the_migration_assigns_existing_people(self):
        User.objects.bulk_create([User(name=role, email=f'{role}@example.com', role=role) for role in ('ADMIN', 'EDITOR', 'VIEWER', 'USER')])
        import_module('accounts.migrations.0005_staff_groups').create_groups(apps, None)
        found = {user.role: self.groups(user) for user in User.objects.all()}
        self.assertEqual(found, {
            'SUPER_ADMIN': ['Super Admin'], 'REPORTER': ['Reporter'], 'ADMIN': ['Editor'], 'EDITOR': ['Editor'], 'VIEWER': [], 'USER': [],
        })


class DjangoAdminTests(AccountTestCase):
    def test_it_is_hidden_unless_the_address_is_allowed(self):
        for allowed, code in (('', 404), ('10.0.0.0/8', 404), ('nonsense', 404), ('10.0.0.0/8, 127.0.0.1', 200)):
            with self.subTest(allowed=allowed), patch.dict('os.environ', {'DJANGO_ADMIN_ALLOWED_IPS': allowed}):
                self.assertEqual(self.client.get('/admin/login/').status_code, code)

    @patch.dict('os.environ', {'DJANGO_ADMIN_ALLOWED_IPS': '127.0.0.1'})
    def test_only_a_super_admin_gets_in(self):
        User.objects.update(is_staff=True)
        for user, code in ((self.reporter, 302), (self.admin, 200)):
            user.refresh_from_db()
            self.client.force_login(user, 'accounts.backends.NextAuthBackend')
            self.assertEqual(self.client.get('/admin/').status_code, code)
