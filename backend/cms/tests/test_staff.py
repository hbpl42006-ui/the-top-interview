"""The rules of the staff panel: who may do what, the dashboard, the front page list and the photo library."""
import io
from datetime import timedelta
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from PIL import Image

from accounts.models import Notification
from cms.models import AuditLog, Content, MediaAsset
from submissions.models import NewsSubmission

from .base import CmsTestCase

URL = '/api/staff/content/'


def photo(name='field.jpg', **options):
    """A picture that says where and with what it was taken."""
    image = Image.new('RGB', (640, 480), 'green')
    exif = image.getexif()
    exif[271] = 'SecretCamera'
    exif.get_ifd(0x8825).update({1: 'N', 2: (26.0, 44.0, 0.0), 3: 'E', 4: (83.0, 53.0, 0.0)})
    out = io.BytesIO()
    image.save(out, 'JPEG', exif=exif)
    return SimpleUploadedFile(name, out.getvalue(), 'image/jpeg')


class ReporterTests(CmsTestCase):
    def test_a_story_from_draft_to_the_website(self):
        client = self.as_role('REPORTER')
        body = {
            'type': 'NEWS', 'title': 'किसानों की फसल बर्बाद', 'excerpt': 'A short summary of it.', 'body': '<p>Text</p>',
            'image': 'https://res.cloudinary.com/x/a.jpg', 'imageAlt': 'A field', 'categoryId': self.category.pk,
        }
        story = client.post(URL, body, format='json').data
        self.assertEqual(client.patch(f"{URL}{story['id']}/", {'title': 'नया शीर्षक'}, format='json').status_code, 200)
        self.assertEqual(client.post(f"{URL}{story['id']}/status/", {'action': 'submit'}, format='json').data['status'], 'IN_REVIEW')
        for action in ('publish', 'archive', 'unpublish'):
            self.assertEqual(client.post(f"{URL}{story['id']}/status/", {'action': action}, format='json').status_code, 403)
        self.assertEqual(self.client.get('/api/news/articles/').data['count'], 0)
        editor = self.as_role('EDITOR')
        self.assertEqual([row['id'] for row in editor.get('/api/staff/dashboard/').data['queue']['items']], [story['id']])
        self.assertEqual(editor.post(f"{URL}{story['id']}/status/", {'action': 'publish'}, format='json').data['status'], 'PUBLISHED')
        self.as_role(None)
        self.assertEqual(self.client.get('/api/news/articles/').data['count'], 1)
        words = list(AuditLog.objects.filter(objectId=story['id']).order_by('id').values_list('userName', 'action'))
        self.assertEqual(words, [('Reporter', 'created'), ('Reporter', 'submitted for review'), ('Editor', 'published')])

    def test_editing_is_logged(self):
        story = self.make()
        self.as_role('REPORTER').patch(f'{URL}{story.pk}/', {'title': 'New'}, format='json')
        self.assertTrue(AuditLog.objects.filter(action='edited', objectId=story.pk, userName='Reporter').exists())

    def test_reporters_do_not_start_special_reports(self):
        self.assertEqual(self.as_role('REPORTER').post(URL, {'type': 'SPECIAL_REPORT', 'title': 'x'}, format='json').status_code, 403)
        self.assertEqual(self.as_role('EDITOR').post(URL, {'type': 'SPECIAL_REPORT', 'title': 'x'}, format='json').status_code, 201)

    def test_reporters_see_assigned_submissions_without_contact(self):
        values = {'name': 'Secret Name', 'contact': '9876543210', 'description': 'Road broken near the school for days', 'location': 'Kushinagar'}
        mine = NewsSubmission.objects.create(assignedTo=self.users['REPORTER'], **values)
        other = NewsSubmission.objects.create(**values)
        client = self.as_role('REPORTER')
        self.assertEqual([row['id'] for row in client.get('/api/staff/submissions/').data['results']], [mine.pk])
        response = client.get(f'/api/staff/submissions/{mine.pk}/')
        self.assertNotContains(response, '9876543210')
        self.assertNotContains(response, 'Secret Name')
        self.assertEqual(client.get(f'/api/staff/submissions/{other.pk}/').status_code, 404)
        self.assertContains(self.as_role('EDITOR').get(f'/api/staff/submissions/{mine.pk}/'), '9876543210')

    def test_an_editor_asks_for_changes(self):
        story = self.make(status='IN_REVIEW')
        url = f'{URL}{story.pk}/'
        sent_back = self.as_role('EDITOR').post(f'{url}status/', {'action': 'withdraw', 'note': 'Add a quote'}, format='json').data
        self.assertEqual((sent_back['status'], sent_back['displayStatus'], sent_back['reviewNote']), ('DRAFT', 'NEEDS_INFO', 'Add a quote'))
        client = self.as_role('REPORTER')
        self.assertEqual(client.get('/api/staff/dashboard/').data['queue']['items'][0]['displayStatus'], 'NEEDS_INFO')
        self.assertEqual(client.get(URL, {'status': 'NEEDS_INFO'}).data['count'], 1)
        client.patch(url, {'reviewNote': ''}, format='json')
        self.assertEqual(client.get(url).data['reviewNote'], 'Add a quote')
        again = client.post(f'{url}status/', {'action': 'submit'}, format='json').data
        self.assertEqual((again['status'], again['reviewNote']), ('IN_REVIEW', ''))


class DashboardTests(CmsTestCase):
    def test_numbers(self):
        now = timezone.now()
        self.make('draft')
        self.make('other-draft', reporter=self.other_reporter)
        self.make('review', reporter=self.other_reporter, status='IN_REVIEW')
        self.make('live', reporter=self.other_reporter, status='PUBLISHED', publishedAt=now)
        self.make('old', status='PUBLISHED', publishedAt=now - timedelta(days=8))
        self.make('later', status='PUBLISHED', publishedAt=now + timedelta(days=2))
        tiles = {role: self.as_role(role).get('/api/staff/dashboard/').data['tiles'] for role in ('REPORTER', 'EDITOR')}
        names = ('drafts', 'inReview', 'scheduledToday', 'publishedThisWeek')
        self.assertEqual([tiles['REPORTER'][name] for name in names], [1, 0, 0, 0])
        self.assertEqual([tiles['EDITOR'][name] for name in names], [0, 1, 0, 1])

    def test_filters_for_the_lists(self):
        self.make('mine', createdBy=self.users['EDITOR'], reporter=None, extra={'videoUrl': 'https://www.youtube.com/embed/abcdefghijk'})
        self.make('other', extra={'videoUrl': ''})
        client = self.as_role('EDITOR')
        for name in ('mine', 'hasVideo'):
            self.assertEqual([row['slug'] for row in client.get(URL, {name: 'true'}).data['results']], ['mine'])


class HighlightTests(CmsTestCase):
    def test_editors_choose_the_lead(self):
        story, draft = self.make('a', status='PUBLISHED'), self.make('b')
        url = '/api/staff/highlights/'
        client = self.as_role('EDITOR')
        body = {'id': story.pk, 'field': 'isFeatured', 'on': True}
        self.assertEqual([row['id'] for row in client.post(url, body, format='json').data['isFeatured']], [story.pk])
        self.assertEqual(client.post(url, {**body, 'id': draft.pk}, format='json').status_code, 400)
        self.assertEqual(client.post(url, {**body, 'field': 'status'}, format='json').status_code, 400)
        self.assertEqual(client.post(url, {**body, 'on': False}, format='json').data['isFeatured'], [])
        self.assertEqual(self.as_role('REPORTER').post(url, body, format='json').status_code, 403)
        self.assertEqual(AuditLog.objects.filter(objectId=story.pk).count(), 2)


class HomePageTimeTests(CmsTestCase):
    HIGHLIGHTS = '/api/staff/highlights/'

    def ago(self, **time):
        return timezone.now() - timedelta(**time)

    def public(self, slug):
        return self.as_role(None).get(f'/api/news/articles/?slug={slug}').data['results'][0]

    def patch(self, story, role='EDITOR', **body):
        return self.as_role(role).patch(f'/api/staff/content/{story.pk}/', body, format='json')

    def test_breaking_ends_six_hours_after_it_was_marked(self):
        story = self.make('a', status='PUBLISHED', publishedAt=self.ago(days=1))
        self.assertTrue(self.patch(story, isBreaking=True).data['isBreaking'])
        until = self.public('a')['breakingUntil']
        self.assertAlmostEqual((parse_datetime(until) - timezone.now()).total_seconds(), 6 * 3600, delta=60)
        story.refresh_from_db()
        story.extra['breakingAt'] = self.ago(hours=6, minutes=1).isoformat()
        story.save()
        editor = self.as_role('EDITOR')
        self.assertFalse(editor.get(f'/api/staff/content/{story.pk}/').data['isBreaking'])
        self.assertEqual(editor.get(self.HIGHLIGHTS).data['isBreaking'], [])
        # It can be marked again, which starts a new six hours.
        again = editor.post(self.HIGHLIGHTS, {'id': story.pk, 'field': 'isBreaking', 'on': True}, format='json')
        self.assertEqual(len(again.data['isBreaking']), 1)

    def test_breaking_of_a_draft_starts_when_it_is_published(self):
        story = self.make('a', isBreaking=True, extra={'breakingAt': self.ago(days=2).isoformat()})
        self.assertTrue(story.still_breaking)
        story.status, story.publishedAt = 'PUBLISHED', self.ago(hours=5)
        self.assertTrue(story.still_breaking)
        story.publishedAt = self.ago(hours=7)
        self.assertFalse(story.still_breaking)

    def test_hero_lasts_twelve_hours_unless_the_editor_picks_times(self):
        story = self.make('a', status='PUBLISHED', publishedAt=self.ago(days=3))
        self.patch(story, isFeatured=True)
        row = self.public('a')
        self.assertEqual(row['heroUntil'] - row['heroFrom'], timedelta(hours=12))
        self.assertAlmostEqual((row['heroFrom'] - timezone.now()).total_seconds(), 0, delta=60)
        start, end = timezone.now() + timedelta(hours=1), timezone.now() + timedelta(hours=3)
        saved = self.patch(story, extra={'heroFrom': start.isoformat(), 'heroUntil': end.isoformat()})
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(self.public('a')['heroUntil'], end)
        wrong = self.patch(story, extra={'heroFrom': end.isoformat(), 'heroUntil': start.isoformat()})
        self.assertEqual(wrong.status_code, 400)

    def test_a_finished_hero_turn_can_start_again(self):
        old = {'heroFrom': self.ago(days=2).isoformat(), 'heroUntil': self.ago(days=1).isoformat()}
        story = self.make('a', status='PUBLISHED', publishedAt=self.ago(days=3), isFeatured=True, extra=old)
        self.assertFalse(self.as_role('EDITOR').get(f'/api/staff/content/{story.pk}/').data['isFeatured'])
        self.assertTrue(self.patch(story, isFeatured=True).data['isFeatured'])
        story.refresh_from_db()
        self.assertGreater(story.hero_window[1], timezone.now() + timedelta(hours=11))

    def test_reporters_cannot_set_hero_times(self):
        story = self.make('a')
        end = (timezone.now() + timedelta(days=9)).isoformat()
        self.assertEqual(self.patch(story, 'REPORTER', extra={'heroUntil': end, 'imageCaption': 'A field'}).status_code, 200)
        story.refresh_from_db()
        self.assertEqual(story.extra, {'imageCaption': 'A field'})

    def test_photo_caption_reaches_the_website(self):
        story = self.make('a', status='PUBLISHED')
        self.patch(story, extra={'filePhoto': True, 'imageCaption': ' स्तूप ', 'imageCredit': 'Asha'})
        row = self.public('a')
        self.assertEqual((row['filePhoto'], row['imageCaption'], row['imageCredit']), (True, 'स्तूप', 'Asha'))

    def test_stories_of_one_place(self):
        self.make('a', status='PUBLISHED').locationLinks.create(city=self.city)
        self.make('b', status='PUBLISHED')
        rows = self.as_role(None).get('/api/news/articles/?city__name=Kushinagar').data['results']
        self.assertEqual([row['slug'] for row in rows], ['a'])


class LibraryTests(CmsTestCase):
    def upload(self, role='REPORTER', file=None, **body):
        ticket = self.as_role(role).post('/api/staff/media/ticket/').data.get('ticket')
        self.as_role(None)
        self.sent = {}

        def cloud(upload, folder, kind):
            self.sent['bytes'] = upload.read()
            return 'https://res.cloudinary.com/x/library/a.jpg'
        with patch('cms.staff_views.upload_file', cloud):
            return self.client.post('/api/staff/media/upload/', {'ticket': ticket or '', 'file': file or photo(), **body})

    def test_the_public_copy_has_no_camera_details(self):
        response = self.upload(alt='A green field')
        self.assertEqual(response.status_code, 201)
        self.assertEqual((response.data['alt'], response.data['uploadedBy']), ('A green field', 'Reporter'))
        self.assertNotIn(b'SecretCamera', self.sent['bytes'])
        self.assertFalse(Image.open(io.BytesIO(self.sent['bytes'])).getexif())
        asset = MediaAsset.objects.get()
        link = self.as_role('REPORTER').post(f'/api/staff/media/{asset.pk}/download/').data['url']
        self.as_role(None)
        original = self.client.get(link)
        self.assertIn(b'SecretCamera', b''.join(original.streaming_content))
        self.assertIn('field.jpg', original['Content-Disposition'])
        self.assertEqual(self.client.get('/api/staff/media/file/wrong/').status_code, 404)
        self.assertEqual(list(AuditLog.objects.order_by('id').values_list('action', flat=True)), ['uploaded', 'downloaded'])

    def test_who_may_upload(self):
        self.assertEqual(self.upload('VIEWER').status_code, 403)
        self.as_role(None)
        self.assertEqual(self.client.post('/api/staff/media/upload/', {'file': photo()}).status_code, 403)
        self.assertEqual(self.client.post('/api/staff/media/upload/', {'ticket': 'x', 'file': photo()}).status_code, 403)
        fake = SimpleUploadedFile('a.jpg', b'<script>alert(1)</script>', 'image/jpeg')
        self.assertEqual(self.upload(file=fake).status_code, 400)
        self.assertEqual(MediaAsset.objects.count(), 0)

    def test_reporters_cannot_change_photos(self):
        url = f"/api/staff/media/{self.upload().data['id']}/"
        client = self.as_role('REPORTER')
        self.assertEqual(client.patch(url, {'alt': 'x'}, format='json').status_code, 403)
        self.assertEqual(client.post(f'{url}hide/').status_code, 403)
        self.assertEqual(client.delete(url).status_code, 405)
        client = self.as_role('EDITOR')
        self.assertEqual(client.get('/api/staff/media/', {'needsAlt': 'true'}).data['count'], 1)
        self.assertEqual(client.patch(url, {'alt': 'A field'}, format='json').data['alt'], 'A field')
        client.post(f'{url}hide/')
        self.assertEqual(client.get('/api/staff/media/').data['count'], 0)
        self.assertEqual(client.get('/api/staff/media/', {'show': 'hidden', 'q': 'field'}).data['count'], 1)

    def test_publishing_fills_an_empty_description(self):
        asset = self.upload().data
        self.as_role('EDITOR').post(f"{URL}{self.make(image=asset['url']).pk}/status/", {'action': 'publish'}, format='json')
        self.assertEqual(MediaAsset.objects.get().alt, 'A field')


class PublicTests(CmsTestCase):
    def test_nothing_internal_is_public(self):
        """Every public list, read without a login, while drafts, submissions, photos and log entries exist."""
        secret = 'ZZSECRET'
        self.make('draft-story', title=secret)
        self.make('review-story', title=secret, status='IN_REVIEW')
        self.make('sent-back', title=secret, reviewNote=secret)
        self.make('later-story', title=secret, status='PUBLISHED', publishedAt=timezone.now() + timedelta(days=1))
        self.make('live-story', status='PUBLISHED')
        NewsSubmission.objects.create(name=secret, contact='9876543210', description=secret * 5, location='X')
        MediaAsset.objects.create(url='https://x/a.jpg', original='library/a.jpg', name=secret, mimeType='image/jpeg', size=1)
        AuditLog.objects.create(userName=secret, action='signed in', objectType='User', objectId='1', objectTitle=secret)
        Notification.objects.create(user=self.users['SUPER_ADMIN'], title=secret, body=secret)
        self.as_role(None)
        public = (
            'news/articles', 'news/ground-reports', 'news/special-reports', 'news/reporters', 'news/team', 'news/comments', 'media/interviews',
            'media/episodes', 'media/videos', 'core/categories', 'core/tags', 'core/states', 'core/cities', 'core/settings', 'marketing/ads',
        )
        for path in public:
            with self.subTest(path=path):
                response = self.client.get(f'/api/{path}/')
                self.assertIn(response.status_code, (200, 404))
                self.assertNotIn(secret, response.content.decode())
        self.assertNotIn(secret, self.client.get('/api/search/', {'q': secret}).content.decode())
        for path in ('submissions/news-tips', 'submissions/contact', 'submissions/newsletter'):
            self.assertEqual(self.client.get(f'/api/{path}/').status_code, 405)
        for path in ('staff/content', 'staff/submissions', 'staff/media', 'cms/audit', 'cms/content', 'accounts/notifications'):
            self.assertEqual(self.client.get(f'/api/{path}/').status_code, 401)
        self.assertEqual(Content.objects.count(), 5)
