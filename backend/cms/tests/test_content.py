from datetime import timedelta

from django.db import IntegrityError, connection, transaction
from django.test import SimpleTestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from cms.models import AuditLog, Content
from cms.text import clean_html, embed_url, html_to_text, make_slug, text_to_html

from .base import CmsTestCase


class TextTests(SimpleTestCase):
    def test_unsafe_and_word_markup_is_removed(self):
        dirty = '<p class="MsoNormal" style="mso-x:1" onclick="x()">Hi<script>alert(1)</script></p><a href="javascript:x()">a</a><o:p></o:p>'
        clean = clean_html(dirty)
        for bad in ('script', 'Mso', 'style', 'onclick', 'javascript', 'o:p'):
            self.assertNotIn(bad, clean)
        self.assertIn('<p>Hi</p>', clean)

    def test_hindi_text_is_unchanged(self):
        text = 'क्षेत्र में श्रमिकों ने प्रदर्शन किया, ज़िला मुख्यालय पर कड़ी सुरक्षा'
        self.assertEqual(clean_html(f'<h2>{text}</h2><p>{text}</p>'), f'<h2>{text}</h2><p>{text}</p>')

    def test_plain_text_round_trip(self):
        text = 'First & <b>\n\nSecond\nline'
        self.assertEqual(html_to_text(text_to_html(text)), text)

    def test_slugs(self):
        self.assertEqual(make_slug("Farmers' Loss: 2026!"), 'farmers-loss-2026')
        self.assertRegex(make_slug('बिहार में बाढ़'), r'^[a-z0-9-]+$')

    def test_youtube_links_become_embeds(self):
        for link in ('https://youtu.be/EZO01QprsNE?si=x', 'https://www.youtube.com/watch?v=EZO01QprsNE'):
            self.assertIn('/embed/EZO01QprsNE', embed_url(link))


class ContentModelTests(CmsTestCase):
    def test_live_excludes_everything_readers_must_not_see(self):
        live = self.make('live', status='PUBLISHED')
        for status in ('DRAFT', 'IN_REVIEW', 'ARCHIVED'):
            self.make(status.lower(), status=status, publishedAt=timezone.now() - timedelta(days=1))
        scheduled = self.make('later', status='PUBLISHED', publishedAt=timezone.now() + timedelta(hours=1))
        self.make('deleted', status='PUBLISHED', deletedAt=timezone.now())
        self.make('no-date', status='PUBLISHED', publishedAt=None)
        self.assertEqual(list(Content.objects.live()), [live])
        self.assertEqual(list(Content.objects.scheduled()), [scheduled])
        self.assertEqual(scheduled.display_status, 'SCHEDULED')
        self.assertTrue(live.is_live)
        self.assertFalse(scheduled.is_live)

    def test_a_scheduled_story_goes_live_by_itself(self):
        story = self.make(status='PUBLISHED', publishedAt=timezone.now() + timedelta(hours=1))
        self.assertFalse(Content.objects.live().exists())
        Content.objects.filter(pk=story.pk).update(publishedAt=timezone.now() - timedelta(seconds=1))
        self.assertTrue(Content.objects.live().exists())

    def test_slug_is_unique_within_a_type(self):
        self.make('same')
        self.make('same', type='INTERVIEW')
        with self.assertRaises(IntegrityError), transaction.atomic():
            self.make('same')


class EditorApiTests(CmsTestCase):
    url = '/api/staff/content/'

    def test_create_makes_a_draft_and_a_free_slug(self):
        client = self.as_role('EDITOR')
        first = client.post(self.url, {'type': 'NEWS', 'title': 'Flood in Bihar'}, format='json')
        second = client.post(self.url, {'type': 'NEWS', 'title': 'Flood in Bihar'}, format='json')
        self.assertEqual((first.status_code, first.data['slug'], first.data['status']), (201, 'flood-in-bihar', 'DRAFT'))
        self.assertEqual(second.data['slug'], 'flood-in-bihar-2')

    def test_status_cannot_be_set_by_an_edit(self):
        story = self.make()
        response = self.as_role('EDITOR').patch(f'{self.url}{story.pk}/', {'status': 'PUBLISHED', 'publishedAt': '2020-01-01T00:00:00Z'}, format='json')
        self.assertEqual(response.data['status'], 'DRAFT')
        self.assertIsNone(response.data['publishedAt'])

    def test_saves_relations_and_type_fields(self):
        story = self.make(type='INTERVIEW', extra={'guestId': 'old-guest'})
        body = {
            'locationIds': [self.city.pk], 'tagNames': ['#Farmers', 'farmers', 'किसान'], 'titleHi': 'किसान',
            'extra': {'guestName': 'Dr. Verma', 'videoUrl': 'https://youtu.be/EZO01QprsNE', 'unknown': 'x'},
        }
        data = self.as_role('EDITOR').patch(f'{self.url}{story.pk}/', body, format='json').data
        self.assertEqual(data['locations'], [{'id': self.city.pk, 'name': 'Kushinagar'}])
        self.assertCountEqual(data['tags'], ['Farmers', 'किसान'])
        self.assertEqual(data['extra']['guestId'], 'old-guest')
        self.assertIn('/embed/', data['extra']['videoUrl'])
        self.assertNotIn('unknown', data['extra'])

    def test_duplicate_slug_is_refused(self):
        self.make('taken')
        story = self.make('mine')
        response = self.as_role('EDITOR').patch(f'{self.url}{story.pk}/', {'slug': 'taken'}, format='json')
        self.assertEqual(response.status_code, 400)
        check = self.client.get(f'{self.url}slug/', {'type': 'NEWS', 'slug': 'taken', 'id': story.pk}).data
        self.assertFalse(check['available'])

    def test_stale_edit_is_a_conflict(self):
        story = self.make()
        client = self.as_role('EDITOR')
        # An older save, because the Windows clock is too coarse to tell two quick saves apart.
        Content.objects.filter(pk=story.pk).update(updatedAt=timezone.now() - timedelta(minutes=1))
        opened = client.get(f'{self.url}{story.pk}/').data['updatedAt']
        self.assertEqual(client.patch(f'{self.url}{story.pk}/', {'title': 'One', 'baseUpdatedAt': opened}, format='json').status_code, 200)
        late = client.patch(f'{self.url}{story.pk}/', {'title': 'Two', 'baseUpdatedAt': opened}, format='json')
        self.assertEqual(late.status_code, 409)
        story.refresh_from_db()
        self.assertEqual(story.title, 'One')

    def test_a_published_story_cannot_lose_a_required_field(self):
        story = self.make(status='PUBLISHED')
        response = self.as_role('EDITOR').patch(f'{self.url}{story.pk}/', {'imageAlt': ''}, format='json')
        self.assertEqual(response.status_code, 400)
        story.refresh_from_db()
        self.assertEqual(story.imageAlt, 'A field')

    def test_filters_and_search(self):
        self.make('a', title='Flood report', status='PUBLISHED')
        self.make('b', title='Budget', type='INTERVIEW')
        self.make('c', title='Later', status='PUBLISHED', publishedAt=timezone.now() + timedelta(days=1))
        client = self.as_role('EDITOR')

        def slugs(**params):
            return {row['slug'] for row in client.get(self.url, params).data['results']}
        self.assertEqual(slugs(), {'a', 'b', 'c'})
        self.assertEqual(slugs(status='PUBLISHED'), {'a'})
        self.assertEqual(slugs(status='SCHEDULED'), {'c'})
        self.assertEqual(slugs(type='INTERVIEW'), {'b'})
        self.assertEqual(slugs(q='flood'), {'a'})
        self.assertEqual(slugs(category=self.category.pk, reporter=self.reporter.pk), {'a', 'b', 'c'})
        self.assertEqual(slugs(**{'from': (timezone.now() + timedelta(hours=2)).isoformat()}), {'c'})

    def test_audit_log_records_people(self):
        story = self.make()
        client = self.as_role('EDITOR')
        client.patch(f'{self.url}{story.pk}/', {'title': 'New'}, format='json')
        client.patch(f'{self.url}{story.pk}/', {'title': 'Newer'}, format='json')
        client.post(f'{self.url}{story.pk}/status/', {'action': 'publish'}, format='json')
        client.delete(f'{self.url}{story.pk}/')
        rows = list(AuditLog.objects.filter(objectId=story.pk).order_by('id').values_list('userName', 'action'))
        self.assertEqual(rows, [('Editor', 'edited'), ('Editor', 'published'), ('Editor', 'deleted')])


class DashboardTests(CmsTestCase):
    def test_real_numbers_and_analytics_not_connected(self):
        self.make('d1', image='')
        self.make('d2')
        self.make('r1', status='IN_REVIEW')
        now = timezone.now()
        self.make('s1', status='PUBLISHED', publishedAt=now + timedelta(minutes=5))
        data = self.as_role('SUPER_ADMIN').get('/api/cms/dashboard/', {'dayStart': (now - timedelta(hours=1)).isoformat()}).data
        counts = {key: value['count'] for key, value in data['content'].items()}
        self.assertEqual(counts, {'inReview': 1, 'drafts': 2, 'scheduledToday': 1, 'needsImage': 1})
        self.assertEqual(data['analytics'], {'connected': False})
        titles = {key: sorted(row['slug'] for row in value['items']) for key, value in data['content'].items()}
        self.assertEqual(titles, {'inReview': ['r1'], 'drafts': ['d1', 'd2'], 'scheduledToday': ['s1'], 'needsImage': ['d1']})

    def test_a_visit_needs_few_queries(self):
        for number in range(6):
            self.make(f'd{number}', image='')
        client = self.as_role('SUPER_ADMIN')
        with CaptureQueriesContext(connection) as queries:
            client.get('/api/cms/dashboard/')
        self.assertLessEqual(len(queries), 13)

    def test_pageviews_are_counted_without_personal_data(self):
        from core.models import AnalyticsEvent
        self.client.post('/api/core/track/', {'path': '/news/a', 'referrer': 'google.com', 'country': 'IN'}, format='json', REMOTE_ADDR='203.0.113.9')
        event = AnalyticsEvent.objects.get()
        self.assertNotIn('203.0.113.9', str(event.__dict__))
        self.assertEqual(self.client.post('/api/core/track/', {'path': 'https://evil.test'}, format='json').status_code, 400)
        analytics = self.as_role('SUPER_ADMIN').get('/api/cms/dashboard/').data['analytics']
        self.assertEqual((analytics['views'], analytics['dailyVisitors']), (1, 1))
