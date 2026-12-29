from accounts.models import User
from cms.models import Content
from core.models import Category
from news.models import Comment

from .base import CmsTestCase

URL = '/api/cms/content/'


class RoleTests(CmsTestCase):
    def codes(self, method, url, body=None, roles=(None, 'USER', 'VIEWER', 'REPORTER', 'EDITOR', 'SUPER_ADMIN')):
        result = {}
        for role in roles:
            self.as_role(role)
            result[role] = getattr(self.client, method)(url, body, format='json' if method != 'get' else None).status_code
        return result

    def test_who_can_open_each_section(self):
        none = {None: 401, 'USER': 403}
        expected = {
            'content': {**none, 'VIEWER': 200, 'REPORTER': 200, 'EDITOR': 200, 'SUPER_ADMIN': 200},
            'categories': {**none, 'VIEWER': 403, 'REPORTER': 200, 'EDITOR': 200, 'SUPER_ADMIN': 200},
            'reporters': {**none, 'VIEWER': 200, 'REPORTER': 403, 'EDITOR': 200, 'SUPER_ADMIN': 200},
            'videos': {**none, 'VIEWER': 200, 'REPORTER': 403, 'EDITOR': 200, 'SUPER_ADMIN': 200},
            'comments': {**none, 'VIEWER': 403, 'REPORTER': 403, 'EDITOR': 200, 'SUPER_ADMIN': 200},
            'submissions': {**none, 'VIEWER': 403, 'REPORTER': 403, 'EDITOR': 200, 'SUPER_ADMIN': 200},
            'newsletter': {**none, 'VIEWER': 403, 'REPORTER': 403, 'EDITOR': 403, 'SUPER_ADMIN': 200},
            'audit': {**none, 'VIEWER': 403, 'REPORTER': 403, 'EDITOR': 403, 'SUPER_ADMIN': 200},
            'users': {**none, 'VIEWER': 403, 'REPORTER': 403, 'EDITOR': 403, 'SUPER_ADMIN': 200},
            'dashboard': {**none, 'VIEWER': 200, 'REPORTER': 200, 'EDITOR': 200, 'SUPER_ADMIN': 200},
        }
        for section, codes in expected.items():
            with self.subTest(section=section):
                self.assertEqual(self.codes('get', f'/api/cms/{section}/'), codes)

    def test_who_can_create_a_story(self):
        codes = self.codes('post', URL, {'type': 'NEWS', 'title': 'A title'})
        self.assertEqual(codes, {None: 401, 'USER': 403, 'VIEWER': 403, 'REPORTER': 201, 'EDITOR': 201, 'SUPER_ADMIN': 201})

    def test_who_can_publish(self):
        for role, code in ((None, 401), ('USER', 403), ('VIEWER', 403), ('REPORTER', 403), ('EDITOR', 200), ('SUPER_ADMIN', 200)):
            with self.subTest(role=role):
                story = self.make(f'p-{role}')
                self.assertEqual(self.as_role(role).post(f'{URL}{story.pk}/status/', {'action': 'publish'}, format='json').status_code, code)
                story.refresh_from_db()
                self.assertEqual(story.status, 'PUBLISHED' if code == 200 else 'DRAFT')
        bulk = self.codes('post', f'{URL}bulk/', {'ids': [self.make('b').pk], 'action': 'archive'}, roles=('VIEWER', 'REPORTER', 'EDITOR'))
        self.assertEqual(bulk, {'VIEWER': 403, 'REPORTER': 403, 'EDITOR': 200})

    def test_viewer_only_reads(self):
        story = self.make()
        client = self.as_role('VIEWER')
        self.assertEqual(client.get(f'{URL}{story.pk}/').status_code, 200)
        self.assertEqual(client.patch(f'{URL}{story.pk}/', {'title': 'x'}, format='json').status_code, 403)
        self.assertEqual(client.delete(f'{URL}{story.pk}/').status_code, 403)
        self.assertEqual(client.post('/api/cms/videos/', {}, format='json').status_code, 403)

    def test_reporter_works_only_on_own_unpublished_stories(self):
        client = self.as_role('REPORTER')
        own = self.make('own')
        other = self.make('other', reporter=self.other_reporter)
        self.assertEqual(client.patch(f'{URL}{own.pk}/', {'title': 'Mine'}, format='json').status_code, 200)
        self.assertEqual(client.post(f'{URL}{own.pk}/status/', {'action': 'submit'}, format='json').data['status'], 'IN_REVIEW')
        for call in (
            lambda: client.get(f'{URL}{other.pk}/'), lambda: client.patch(f'{URL}{other.pk}/', {'title': 'x'}, format='json'),
            lambda: client.delete(f'{URL}{other.pk}/'), lambda: client.post(f'{URL}{other.pk}/status/', {'action': 'submit'}, format='json'),
        ):
            self.assertEqual(call().status_code, 404)
        self.assertEqual([row['slug'] for row in client.get(URL).data['results']], ['own'])
        published = self.make('done', status='PUBLISHED')
        self.assertEqual(client.patch(f'{URL}{published.pk}/', {'title': 'x'}, format='json').status_code, 403)
        self.assertEqual(client.delete(f'{URL}{published.pk}/').status_code, 403)

    def test_reporter_cannot_use_another_name_or_editor_fields(self):
        client = self.as_role('REPORTER')
        body = {'type': 'NEWS', 'title': 'T', 'reporterId': self.other_reporter.pk, 'isBreaking': True, 'extra': {'factCheck': 'VERIFIED'}}
        created = Content.objects.get(pk=client.post(URL, body, format='json').data['id'])
        self.assertEqual((created.reporter, created.isBreaking, created.extra.get('factCheck')), (self.reporter, False, None))
        client.patch(f'{URL}{created.pk}/', {**body, 'type': 'NEWS'}, format='json')
        created.refresh_from_db()
        self.assertEqual((created.reporter, created.isBreaking, created.extra.get('factCheck') or None), (self.reporter, False, None))

    def test_only_super_admin_manages_accounts(self):
        target = self.users['USER']
        body = {'role': 'SUPER_ADMIN'}
        codes = self.codes('patch', f'/api/cms/users/{target.pk}/', body, roles=('USER', 'REPORTER', 'EDITOR', 'ADMIN'))
        self.assertEqual(set(codes.values()), {403})
        self.assertEqual(self.as_role('EDITOR').patch(f'/api/cms/reporters/{self.other_reporter.pk}/', {'userId': self.users['EDITOR'].pk}, format='json').status_code, 403)
        client = self.as_role('SUPER_ADMIN')
        made = client.post('/api/cms/users/', {'name': 'New', 'email': 'new@example.com', 'role': 'EDITOR', 'password': 'Kushinagar-2026'}, format='json')
        self.assertEqual(made.status_code, 201)
        self.assertNotIn('password', made.data)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post('/api/auth/login/', {'email': 'new@example.com', 'password': 'Kushinagar-2026'}, format='json').status_code, 200)

    def test_the_last_super_admin_is_protected(self):
        client = self.as_role('SUPER_ADMIN')
        me = self.users['SUPER_ADMIN']
        self.assertEqual(client.patch(f'/api/cms/users/{me.pk}/', {'role': 'EDITOR'}, format='json').status_code, 400)
        self.assertEqual(client.delete(f'/api/cms/users/{me.pk}/').status_code, 400)
        self.assertTrue(User.objects.filter(pk=me.pk, role='SUPER_ADMIN').exists())

    def test_items_in_use_cannot_be_deleted(self):
        self.make()
        client = self.as_role('EDITOR')
        self.assertEqual(client.delete(f'/api/cms/categories/{self.category.pk}/').status_code, 400)
        self.assertEqual(client.delete(f'/api/cms/reporters/{self.reporter.pk}/').status_code, 400)
        unused = Category.objects.create(name='Unused', slug='unused')
        self.assertEqual(client.delete(f'/api/cms/categories/{unused.pk}/').status_code, 204)

    def test_states_and_cities(self):
        client = self.as_role('EDITOR')
        from cms.models import ContentLocation
        ContentLocation.objects.create(content=self.make(), city=self.city)
        url = f'/api/cms/states/{self.state.pk}/'
        self.assertEqual(client.patch(url, {'cities': ['Deoria']}, format='json').status_code, 400)
        names = [city['name'] for city in client.patch(url, {'cities': ['Kushinagar', 'Deoria']}, format='json').data['cities']]
        self.assertEqual(names, ['Deoria', 'Kushinagar'])

    def test_comment_moderation(self):
        comment = Comment.objects.create(content=self.make(status='PUBLISHED'), name='A', message='Hi')
        codes = self.codes('patch', f'/api/cms/comments/{comment.pk}/', {'status': 'APPROVED'}, roles=('VIEWER', 'REPORTER', 'MODERATOR'))
        self.assertEqual(codes, {'VIEWER': 403, 'REPORTER': 403, 'MODERATOR': 200})
