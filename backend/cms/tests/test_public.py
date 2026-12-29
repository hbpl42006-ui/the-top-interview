from datetime import timedelta
from unittest import mock

from django.core import signing
from django.utils import timezone

from cms import services
from media_content.models import Podcast, PodcastEpisode, Video
from news.models import Comment
from submissions.models import ContactSubmission, NewsletterSubscriber, NewsSubmission

from .base import CmsTestCase

ENDPOINTS = {
    'NEWS': '/api/news/articles/', 'GROUND_REPORT': '/api/news/ground-reports/',
    'INTERVIEW': '/api/media/interviews/', 'SPECIAL_REPORT': '/api/news/special-reports/',
}


class PublicVisibilityTests(CmsTestCase):
    def hidden_stories(self, story_type):
        past = timezone.now() - timedelta(days=1)
        return [
            self.make('draft', type=story_type, title='secretdraft', publishedAt=past),
            self.make('review', type=story_type, title='secretreview', status='IN_REVIEW', publishedAt=past),
            self.make('archived', type=story_type, title='secretarchived', status='ARCHIVED', publishedAt=past),
            self.make('later', type=story_type, title='secretlater', status='PUBLISHED', publishedAt=timezone.now() + timedelta(days=1)),
            self.make('deleted', type=story_type, title='secretdeleted', status='PUBLISHED', deletedAt=timezone.now()),
        ]

    def test_only_live_stories_are_served(self):
        for story_type, url in ENDPOINTS.items():
            with self.subTest(story_type=story_type):
                hidden = self.hidden_stories(story_type)
                self.make('live', type=story_type, status='PUBLISHED')
                # Being signed in must not reveal more through the public address.
                for role in (None, 'SUPER_ADMIN'):
                    self.as_role(role)
                    self.assertEqual([row['slug'] for row in self.client.get(url).data['results']], ['live'])
                    for query in ({'status': 'DRAFT'}, {'limit': 50}, {'search': 'secret'}, {'ordering': '-views'}):
                        self.assertNotIn('secret', str(self.client.get(url, query).content))
                    for story in hidden:
                        self.assertEqual(self.client.get(f'{url}{story.slug}/').status_code, 404)
                    self.assertEqual(self.client.get(f'{url}live/').status_code, 200)
                self.assertEqual(self.client.get('/api/search/', {'q': 'secret'}).data, [])

    def test_counts_ignore_hidden_stories(self):
        from cms.models import ContentLocation
        for story in [*self.hidden_stories('NEWS'), self.make('live', status='PUBLISHED')]:
            ContentLocation.objects.create(content=story, city=self.city)
        self.assertEqual(self.client.get('/api/core/states/').data['results'][0]['storyCount'], 1)
        self.assertEqual(self.client.get('/api/news/reporters/asha/').data['articleCount'], 1)
        self.assertEqual(self.client.get('/api/core/categories/').data['results'][0]['storyCount'], 1)

    def test_public_endpoints_cannot_write(self):
        self.make('live', status='PUBLISHED')
        self.as_role('SUPER_ADMIN')
        urls = [f'{ENDPOINTS["NEWS"]}live/', '/api/news/reporters/asha/', f'/api/core/categories/{self.category.pk}/', f'/api/accounts/users/{self.users["USER"].pk}/']
        for url in urls:
            for method in ('put', 'patch', 'delete'):
                with self.subTest(url=url, method=method):
                    self.assertIn(getattr(self.client, method)(url, {'role': 'SUPER_ADMIN'}, format='json').status_code, (404, 405))
        for url in (*ENDPOINTS.values(), '/api/core/categories/', '/api/marketing/ads/', '/api/news/team/', '/api/media/videos/'):
            with self.subTest(url=url):
                self.assertEqual(self.client.post(url, {}, format='json').status_code, 405)

    def test_old_field_names_still_work(self):
        self.make('n', status='PUBLISHED', extra={'factCheck': 'VERIFIED'})
        self.make('i', type='INTERVIEW', status='PUBLISHED', extra={'guestName': 'Dr. Verma', 'duration': '10:00'})
        news = self.client.get(f'{ENDPOINTS["NEWS"]}n/').data
        self.assertEqual((news['body'], news['bodyHtml'], news['category']['name'], news['reporter']['slug']), ('Story text', '<p>Story text</p>', 'Politics', 'asha'))
        interview = self.client.get(f'{ENDPOINTS["INTERVIEW"]}i/').data
        self.assertEqual((interview['guestDetail']['name'], interview['duration'], interview['reporter']), ('Dr. Verma', '10:00', self.reporter.pk))
        self.assertNotIn('bodyHtml', self.client.get(ENDPOINTS['NEWS']).data['results'][0])

    def test_media_drafts_are_hidden(self):
        podcast = Podcast.objects.create(slug='p')
        for number, status in enumerate(('PUBLISHED', 'DRAFT', 'UNPUBLISHED'), 1):
            PodcastEpisode.objects.create(podcast=podcast, slug=status.lower(), episodeNumber=number, title=status, status=status)
            Video.objects.create(slug=status.lower(), title=status, youtubeId=status, status=status)
        self.assertEqual(self.client.get('/api/media/episodes/').data['count'], 1)
        self.assertEqual(self.client.get('/api/media/episodes/draft/').status_code, 404)
        self.assertEqual(self.client.get('/api/media/videos/').data['count'], 1)
        self.assertCountEqual(self.client.get('/api/media/videos/hidden/').data, ['DRAFT', 'UNPUBLISHED'])


class PreviewTests(CmsTestCase):
    def test_preview_needs_a_valid_signed_token(self):
        story = self.make()
        token = self.as_role('REPORTER').get(f'/api/cms/content/{story.pk}/preview-token/').data['token']
        self.as_role(None)
        response = self.client.get('/api/cms/preview/', {'token': token})
        self.assertEqual((response.status_code, response.data['story']['slug'], response['Cache-Control']), (200, 'story', 'no-store'))
        for bad in ('', token[:-1] + ('a' if token[-1] != 'a' else 'b'), signing.dumps(story.pk, salt='other'), story.pk):
            self.assertEqual(self.client.get('/api/cms/preview/', {'token': bad}).status_code, 404)
        with mock.patch('django.core.signing.time.time', return_value=timezone.now().timestamp() + services.PREVIEW_MAX_AGE + 5):
            self.assertEqual(self.client.get('/api/cms/preview/', {'token': token}).status_code, 404)

    def test_other_reporters_cannot_make_a_token(self):
        story = self.make(reporter=self.other_reporter)
        self.assertEqual(self.as_role('REPORTER').get(f'/api/cms/content/{story.pk}/preview-token/').status_code, 404)


class PublicFormTests(CmsTestCase):
    def test_what_readers_send_is_private(self):
        NewsletterSubscriber.objects.create(email='private@example.com')
        ContactSubmission.objects.create(name='A', email='private@example.com', department='x', message='hello')
        for status, source in (('PENDING', 'PUBLIC_VOICE'), ('PUBLISHED', 'NEWS_TIP'), ('PUBLISHED', 'PUBLIC_VOICE')):
            NewsSubmission.objects.create(name=f'{status}-{source}', contact='9999999999', location='x', category='x', description='x', status=status, source=source)
        self.assertEqual(self.client.get('/api/submissions/newsletter/').status_code, 405)
        self.assertEqual(self.client.get('/api/submissions/contact/').status_code, 405)
        tips = self.client.get('/api/submissions/news-tips/')
        self.assertEqual([row['name'] for row in tips.data['results']], ['PUBLISHED-PUBLIC_VOICE'])
        self.assertNotIn('9999999999', str(tips.content))
        for kind, model in (('newsletter', NewsletterSubscriber), ('contact', ContactSubmission), ('news-tips', NewsSubmission)):
            self.assertEqual(self.client.delete(f'/api/submissions/{kind}/{model.objects.first().pk}/').status_code, 404)

    def test_senders_cannot_choose_the_status(self):
        body = {'name': 'Ram', 'contact': '99999', 'location': 'Deoria', 'category': 'Roads', 'description': 'The road is broken here', 'status': 'PUBLISHED'}
        self.assertEqual(self.client.post('/api/submissions/news-tips/', body, format='json').status_code, 201)
        self.assertEqual(NewsSubmission.objects.get().status, 'PENDING')

    def test_comments_wait_for_approval(self):
        story = self.make(status='PUBLISHED')
        draft = self.make('draft')
        body = {'article': story.pk, 'name': 'Sita', 'message': 'Good report', 'status': 'APPROVED'}
        self.assertEqual(self.client.post('/api/news/comments/', body, format='json').status_code, 201)
        self.assertEqual(self.client.post('/api/news/comments/', {**body, 'article': draft.pk}, format='json').status_code, 400)
        self.assertEqual(self.client.get('/api/news/comments/').data['count'], 0)
        Comment.objects.create(content=story, name='No', message='x', status='REJECTED')
        Comment.objects.filter(name='Sita').update(status='APPROVED')
        rows = self.client.get('/api/news/comments/', {'article': story.pk}).data['results']
        self.assertEqual([row['name'] for row in rows], ['Sita'])

    def test_newsletter_signup_is_repeatable(self):
        for _ in range(2):
            self.assertEqual(self.client.post('/api/submissions/newsletter/', {'email': 'A@example.com'}, format='json').status_code, 201)
        self.assertEqual(NewsletterSubscriber.objects.count(), 1)
        self.assertEqual(self.client.post('/api/submissions/newsletter/', {'email': 'bad'}, format='json').status_code, 400)

    def test_rate_limits(self):
        body = {'name': 'Ram', 'email': 'r@example.com', 'department': 'x', 'message': 'hello there'}
        codes = [self.client.post('/api/submissions/contact/', body, format='json', REMOTE_ADDR='203.0.113.5').status_code for _ in range(11)]
        self.assertEqual(codes, [201] * 10 + [429])
        self.assertEqual(self.client.post('/api/submissions/contact/', body, format='json', REMOTE_ADDR='203.0.113.6').status_code, 201)
        # A made-up address header does not get around the limit.
        spoof = {'REMOTE_ADDR': '203.0.113.5', 'HTTP_X_CLIENT_IP': '1.2.3.4', 'HTTP_X_FORWARDED_FOR': '1.2.3.4'}
        self.assertEqual(self.client.post('/api/submissions/contact/', body, format='json', **spoof).status_code, 429)

    def test_login_is_rate_limited(self):
        codes = [self.client.post('/api/auth/login/', {'email': 'editor@example.com', 'password': 'wrong'}, format='json').status_code for _ in range(11)]
        self.assertEqual((codes[0], codes[-1]), (401, 429))
