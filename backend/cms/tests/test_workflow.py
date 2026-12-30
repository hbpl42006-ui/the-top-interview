from datetime import timedelta

from django.utils import timezone

from cms.models import Content
from cms.services import TRANSITIONS

from .base import CmsTestCase


class TransitionTests(CmsTestCase):
    def act(self, story, action, **body):
        return self.client.post(f'/api/staff/content/{story.pk}/status/', {'action': action, **body}, format='json')

    def test_every_transition(self):
        self.as_role('EDITOR')
        for action, (allowed, target, _) in TRANSITIONS.items():
            for status in ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'):
                with self.subTest(action=action, status=status):
                    story = self.make(f'{action}-{status}', status=status)
                    response = self.act(story, action)
                    story.refresh_from_db()
                    if status in allowed:
                        self.assertEqual((response.status_code, story.status), (200, target))
                    else:
                        self.assertEqual((response.status_code, story.status), (400, status))

    def test_publish_needs_the_required_fields(self):
        self.as_role('EDITOR')
        for field, empty in (('title', ''), ('excerpt', ''), ('image', ''), ('imageAlt', ''), ('category', None), ('body', '<p> </p>')):
            with self.subTest(field=field):
                story = self.make(f'missing-{field}', **{field: empty})
                response = self.act(story, 'publish')
                self.assertEqual(response.status_code, 400)
                self.assertEqual([item['key'] for item in response.data['missing']], [field])

    def test_meta_description_is_only_a_suggestion(self):
        self.as_role('EDITOR')
        response = self.act(self.make(), 'publish')
        self.assertEqual(response.status_code, 200)
        self.assertIn('metaDescription', [c['key'] for c in response.data['checks'] if not c['done']])

    def test_schedule_then_publish_now(self):
        self.as_role('EDITOR')
        story = self.make()
        later = timezone.now() + timedelta(days=1)
        self.assertEqual(self.act(story, 'publish', publishedAt=later.isoformat()).data['displayStatus'], 'SCHEDULED')
        self.assertFalse(Content.objects.live().exists())
        self.assertEqual(self.act(story, 'publish').data['displayStatus'], 'PUBLISHED')
        self.assertTrue(Content.objects.live().exists())

    def test_republishing_keeps_the_original_date(self):
        self.as_role('EDITOR')
        date = timezone.now() - timedelta(days=30)
        story = self.make(status='ARCHIVED', publishedAt=date)
        self.act(story, 'publish')
        story.refresh_from_db()
        self.assertEqual(story.publishedAt, date)

    def test_trash_and_restore(self):
        client = self.as_role('EDITOR')
        story = self.make(status='PUBLISHED')
        self.assertEqual(client.delete(f'/api/staff/content/{story.pk}/').status_code, 204)
        self.assertEqual(self.act(story, 'publish').status_code, 400)
        self.assertEqual(client.get('/api/staff/content/').data['count'], 0)
        self.assertEqual(client.get('/api/staff/content/', {'status': 'TRASH'}).data['count'], 1)
        self.assertEqual(client.post(f'/api/staff/content/{story.pk}/restore/').data['status'], 'DRAFT')

    def test_bulk_reports_what_could_not_be_done(self):
        good, bad = self.make('good'), self.make('bad', image='')
        response = self.as_role('EDITOR').post('/api/staff/content/bulk/', {'ids': [good.pk, bad.pk], 'action': 'publish'}, format='json')
        self.assertEqual(response.data['done'], [good.pk])
        self.assertEqual(response.data['failed'][0]['id'], bad.pk)
