import io
from datetime import timedelta
from io import StringIO
from unittest import mock
from urllib.parse import urlparse

from django.core import mail
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from PIL import Image

from cms.models import AuditLog, Content
from cms.tests.base import CmsTestCase
from submissions import media as files
from submissions import quality, workflow
from submissions.models import NewsSubmission, SubmissionMedia

from . import samples

FORM = '/api/submissions/news-tips/'
ADMIN = '/api/staff/submissions/'
TEXT = 'तमकुही राज में मुख्य सड़क तीन महीने से टूटी है और रोज दुर्घटना हो रही है।'


class SubmissionCase(CmsTestCase):
    def send(self, *uploads, code=201, **fields):
        self.client.force_authenticate(None)
        body = {'name': 'Ram Kumar', 'contact': '9876543210', 'location': 'Gorakhpur, UP', 'category': 'Road/Infrastructure', 'description': TEXT, 'consent': 'true', **fields}
        before = set(NewsSubmission.objects.values_list('pk', flat=True))
        response = self.client.post(FORM, {**body, **({'media': list(uploads)} if uploads else {})}, format='multipart')
        self.assertEqual(response.status_code, code, response.content)
        return NewsSubmission.objects.exclude(pk__in=before).get() if code == 201 else response

    def post(self, submission, action, body, role='EDITOR', code=200):
        response = self.as_role(role).post(f'{ADMIN}{submission.pk}/{action}/', body, format='json')
        self.assertEqual(response.status_code, code, response.content)
        return response.data

    def move(self, submission, status, role='EDITOR', code=200, **extra):
        return self.post(submission, 'status', {'status': status, **extra}, role, code)

    def tick(self, submission, key, value=True, role='EDITOR', code=200):
        response = self.as_role(role).patch(f'{ADMIN}{submission.pk}/checklist/', {'key': key, 'value': value}, format='json')
        self.assertEqual(response.status_code, code, response.content)
        return response.data

    def verify(self, submission):
        self.move(submission, 'UNDER_REVIEW')
        for key in ('contactReachable', 'factsClear', 'mediaMatches', 'secondSource'):
            self.tick(submission, key)
        self.tick(submission, 'namesSomeone', 'no')
        return self.move(submission, 'VERIFIED')

    def detail(self, submission, role='EDITOR'):
        return self.as_role(role).get(f'{ADMIN}{submission.pk}/')

    def read(self, url):
        self.client.force_authenticate(None)
        parts = urlparse(url)
        return self.client.get(parts.path)

    def draft(self, submission):
        ids = [row.pk for row in submission.media.all()]
        content = Content.objects.get(pk=self.post(submission, 'article', {'mediaIds': ids}, code=201)['id'])
        content.title, content.excerpt, content.category, content.imageAlt = 'Road broken', 'The road has been broken.', self.category, 'A road'
        content.body += '<p>Written by the editor.</p>'
        content.save()
        return content

    def publish(self, content, code=200, **body):
        with mock.patch('submissions.workflow.upload_file', side_effect=lambda f, folder, kind: f'https://res.cloudinary.com/x/{kind}/{f.name}') as upload:
            response = self.as_role('EDITOR').post(f'/api/staff/content/{content.pk}/status/', {'action': 'publish', **body}, format='json')
        self.assertEqual(response.status_code, code, response.content)
        content.refresh_from_db()
        return upload


class FormTests(SubmissionCase):
    def test_saved_as_new_and_private(self):
        row = self.send(samples.photo(), samples.video(), status='PUBLISHED')
        self.assertEqual((row.status, row.media.count(), row.isLikelySpam, row.creditName), ('NEW', 2, False, False))
        self.assertTrue(row.consentAt and row.ipHash)
        self.assertNotIn('127.0.0.1', row.ipHash)

    def test_needs_consent_and_enough_text(self):
        self.send(code=400, consent='false')
        self.send(code=400, description='Too short')
        self.assertEqual(NewsSubmission.objects.count(), 0)

    def test_wrong_and_large_files_are_refused(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        fake = SimpleUploadedFile('photo.jpg', b'<script>alert(1)</script>' * 10, 'image/jpeg')
        program = SimpleUploadedFile('clip.mp4', b'MZ' + bytes(200), 'video/mp4')
        broken = SimpleUploadedFile('photo.jpg', samples.photo().read()[:300], 'image/jpeg')
        cut_video = SimpleUploadedFile('clip.mp4', samples.video().read()[:60], 'video/mp4')
        large = SimpleUploadedFile('photo.jpg', samples.photo().read() + bytes(files.IMAGE_MAX_BYTES), 'image/jpeg')
        for bad in (fake, program, broken, cut_video, large):
            self.assertIn('media', self.send(bad, code=400).data)
        self.send(*[samples.photo() for _ in range(6)], code=400)
        self.assertEqual((NewsSubmission.objects.count(), SubmissionMedia.objects.count()), (0, 0))

    def test_type_comes_from_the_content(self):
        row = self.send(samples.photo('evil.php', kind='PNG'))
        self.assertEqual(row.media.get().mimeType, 'image/png')
        self.assertTrue(row.media.get().file.name.endswith('.png'))

    def test_rate_limit(self):
        for number in range(10):
            self.send(description=f'{TEXT} {number}')
        self.send(code=429)

    def test_reader_can_answer_a_question(self):
        row = self.send()
        token = workflow.reply_link(row).split('?t=')[1]
        body = {'token': token, 'message': 'यह फोटो कल की है', 'media': samples.photo()}
        self.assertEqual(self.client.post('/api/submissions/replies/', body, format='multipart').status_code, 404)
        self.move(row, 'NEEDS_INFO', message='Please send a photo')
        self.client.force_authenticate(None)
        body['media'].seek(0)
        self.assertEqual(self.client.post('/api/submissions/replies/', body, format='multipart').status_code, 201)
        self.assertEqual(self.client.post('/api/submissions/replies/', {**body, 'token': token[:-2], 'media': ''}, format='multipart').status_code, 404)
        row.refresh_from_db()
        self.assertEqual((row.replyWaiting, row.media.count(), row.status), (True, 1, 'NEEDS_INFO'))


class PrivacyTests(SubmissionCase):
    def test_no_public_way_to_read_submissions(self):
        row = self.send(samples.photo())
        self.verify(row)
        for role in (None, 'SUPER_ADMIN'):
            client = self.as_role(role)
            for url in (FORM, f'{FORM}{row.pk}/', '/api/submissions/', '/api/submissions/replies/', '/api/submissions/media/x/'):
                self.assertIn(client.get(url).status_code, (401, 404, 405), url)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(ADMIN).status_code, 401)
        for url in ('/api/news/articles/', '/api/news/articles/?fromReaders=true', '/api/search/?q=Gorakhpur'):
            text = str(self.client.get(url).content)
            for secret in ('9876543210', 'Ram Kumar', row.pk):
                self.assertNotIn(secret, text)

    def test_files_need_a_fresh_signed_link(self):
        row = self.send(samples.photo())
        item = row.media.get()
        url = self.post(row, 'file', {'mediaId': item.pk, 'original': True})['url']
        response = self.read(url)
        self.assertEqual((response.status_code, response['Content-Type'], response['Cache-Control']), (200, 'image/jpeg', 'private, no-store'))
        with mock.patch('django.core.signing.time.time', return_value=timezone.now().timestamp() + files.LINK_SECONDS + 5):
            self.assertEqual(self.read(url).status_code, 404)
        self.assertEqual(self.read(url[:-3] + 'x/').status_code, 404)
        self.assertEqual(self.client.get(f'/api/submissions/media/{item.pk}/').status_code, 404)

    def test_videos_load_in_pieces(self):
        row = self.send(samples.video())
        path = urlparse(self.detail(row).data['media'][0]['previewUrl']).path
        whole = b''.join(self.client.get(path).streaming_content)
        part = self.client.get(path, headers={'Range': 'bytes=4-7'})
        self.assertEqual((part.status_code, b''.join(part.streaming_content), part['Content-Range']), (206, b'ftyp', f'bytes 4-7/{len(whole)}'))
        self.assertEqual(self.client.get(path, headers={'Range': 'bytes=999999-'}).status_code, 416)

    def test_copies_have_no_camera_details(self):
        row = self.send(samples.photo(), samples.video())
        picture, clip = row.media.order_by('mimeType')
        self.assertAlmostEqual(picture.metadata['latitude'], samples.LATITUDE, 4)
        self.assertEqual((picture.metadata['camera'], picture.metadata['takenAt']), ('TestPhone Model 9', '2026-12-20T08:15:00'))
        with picture.cleanFile.open('rb') as handle:
            clean = handle.read()
        self.assertEqual(len(Image.open(io.BytesIO(clean)).getexif()), 0)
        self.assertNotIn(b'TestPhone', clean)
        self.assertEqual((clip.metadata['latitude'], clip.metadata['seconds']), (26.6892, 9))
        with clip.file.open('rb') as before, clip.cleanFile.open('rb') as after:
            before, after = before.read(), after.read()
        self.assertEqual(len(before), len(after))
        self.assertTrue(b'TestPhone' in before and b'+26.6892' in before and b'the video itself' in after)
        self.assertFalse(b'TestPhone' in after or b'+26.6892' in after)

    def test_video_with_a_hidden_track_gets_no_copy(self):
        item = self.send(samples.video(handler=b'meta')).media.get()
        self.assertEqual((bool(item.file), bool(item.cleanFile), item.metadata['hiddenTrack']), (True, False, True))

    def test_infected_files_stay_closed(self):
        with mock.patch('submissions.media.scan', return_value='INFECTED'):
            row = self.send(samples.photo())
        item = row.media.get()
        self.assertIn('virus', self.detail(row).data['media'][0]['warnings'][0])
        self.post(row, 'file', {'mediaId': item.pk, 'original': True, 'download': True}, code=400)
        self.assertEqual(self.client.get(f'/api/submissions/media/{files.link_token(item, True)}/').status_code, 404)

    def test_opening_and_downloading_is_logged(self):
        row = self.send(samples.photo())
        item = row.media.get()
        self.assertEqual(self.detail(row).data['media'][0]['downloadName'][10:], '_road_gorakhpur.jpg')
        self.post(row, 'file', {'mediaId': item.pk, 'original': True})
        url = self.post(row, 'file', {'mediaId': item.pk, 'original': True, 'download': True, 'name': '2026-12-20_road_gorakhpur.exe"\r\nX: y'})['url']
        self.assertEqual(self.read(url)['Content-Disposition'], 'attachment; filename="2026-12-20_road_gorakhpur-exe_x_y.jpg"')
        log = AuditLog.objects.filter(objectId=row.pk).values_list('action', 'userName')
        self.assertIn(('opened a file from', 'Editor'), log)
        self.assertIn(('downloaded a file from', 'Editor'), log)
        self.assertNotIn('Ram Kumar', str(AuditLog.objects.values_list('objectTitle', 'detail')))


class WorkflowTests(SubmissionCase):
    def test_only_allowed_steps_work_and_each_is_logged(self):
        every = ['NEW', 'NEEDS_INFO', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'PUBLISHED']
        extra = {'NEEDS_INFO': {'message': 'Send a photo'}, 'REJECTED': {'reason': 'SPAM'}}
        ready = {key: {'value': True} for key in workflow.ITEMS} | {'namesSomeone': {'value': 'no'}}
        for start in every:
            for target in every:
                with self.subTest(start=start, target=target):
                    row = NewsSubmission.objects.create(name='A', contact='x', location='x', category='x', description='x', status=start, checklist=ready)
                    allowed = target in workflow.NEXT[start]
                    data = self.move(row, target, code=200 if allowed else 400, **extra.get(target, {}))
                    row.refresh_from_db()
                    self.assertEqual(row.status, target if allowed else start)
                    self.assertEqual(AuditLog.objects.filter(objectId=row.pk, action='changed status of').count(), int(allowed))
                    if allowed:
                        self.assertEqual(data['nextStatuses'], workflow.NEXT[target])
                        self.assertTrue(AuditLog.objects.filter(objectId=row.pk, user=self.users['EDITOR'], createdAt__isnull=False).exists())

    def test_rejecting_needs_a_reason_from_the_list(self):
        row = self.send()
        for reason in ('', 'BORING'):
            self.move(row, 'REJECTED', code=400, reason=reason)
        self.assertEqual(self.move(row, 'REJECTED', reason='UNVERIFIABLE')['rejectReason'], 'UNVERIFIABLE')
        self.assertEqual(self.move(row, 'UNDER_REVIEW')['rejectReason'], '')

    def test_checklist_is_required(self):
        row = self.send(samples.photo())
        self.tick(row, 'factsClear', code=400)
        self.move(row, 'UNDER_REVIEW')
        self.assertEqual(len(self.move(row, 'VERIFIED', code=400)['missing']), 5)
        for key in ('contactReachable', 'factsClear', 'mediaMatches', 'secondSource'):
            self.tick(row, key)
        self.move(row, 'VERIFIED', code=400)
        self.tick(row, 'namesSomeone', 'yes')
        self.assertEqual(self.move(row, 'VERIFIED', code=400)['missing'], ['Right of reply sought', 'Reviewed by senior editor'])
        self.tick(row, 'rightOfReply')
        self.tick(row, 'seniorReviewed', code=400)
        self.tick(row, 'seniorReviewed', role='ADMIN')
        self.assertEqual(self.move(row, 'VERIFIED')['status'], 'VERIFIED')
        self.tick(row, 'factsClear', False, code=400)

    def test_media_check_needs_media(self):
        row = self.send()
        self.move(row, 'UNDER_REVIEW')
        self.tick(row, 'mediaMatches', code=400)

    @override_settings(EMAIL_HOST='smtp.example.com')
    def test_question_goes_by_email_or_whatsapp(self):
        by_mail = self.send(contact='ram@example.com')
        self.move(by_mail, 'NEEDS_INFO', code=400)
        data = self.move(by_mail, 'NEEDS_INFO', message='Which village?')
        self.assertEqual((mail.outbox[0].to, data['messages'][0]['emailed'], data['messages'][0]['whatsapp']), (['ram@example.com'], True, ''))
        self.assertIn('/public-voice/reply?t=', mail.outbox[0].body)
        by_phone = self.send(description=TEXT + ' दूसरी खबर')
        message = self.move(by_phone, 'NEEDS_INFO', message='Which village?')['messages'][0]
        self.assertEqual((len(mail.outbox), message['emailed']), (1, False))
        self.assertTrue(message['whatsapp'].startswith('https://wa.me/919876543210?text='))

    def test_bulk(self):
        rows = [self.send(description=f'{TEXT} {i}') for i in range(3)]
        client = self.as_role('EDITOR')
        ids = [row.pk for row in rows]
        self.assertEqual(len(client.post(f'{ADMIN}bulk/', {'ids': ids, 'action': 'assign', 'assignedToId': self.users['REPORTER'].pk}, format='json').data['done']), 3)
        self.assertEqual(client.post(f'{ADMIN}bulk/', {'ids': ids, 'action': 'reject'}, format='json').status_code, 400)
        self.assertEqual(len(client.post(f'{ADMIN}bulk/', {'ids': ids[:2], 'action': 'spam'}, format='json').data['done']), 2)
        again = client.post(f'{ADMIN}bulk/', {'ids': ids, 'action': 'reject', 'reason': 'DUPLICATE'}, format='json').data
        self.assertEqual((len(again['done']), len(again['failed'])), (1, 2))
        self.assertEqual(client.get(f'{ADMIN}counts/').data['REJECTED'], 3)


class RoleTests(SubmissionCase):
    def test_who_can_open_the_list(self):
        for role, code in ((None, 401), ('USER', 403), ('VIEWER', 403), ('REPORTER', 200), ('MODERATOR', 200), ('EDITOR', 200), ('SUPER_ADMIN', 200)):
            self.assertEqual(self.as_role(role).get(ADMIN).status_code, code, role)

    def test_contact_is_for_editors_only(self):
        row = self.send(samples.photo())
        self.as_role('EDITOR').patch(f'{ADMIN}{row.pk}/', {'assignedToId': self.users['REPORTER'].pk}, format='json')
        for role in ('REPORTER', 'MODERATOR'):
            response = self.detail(row, role)
            for secret in ('9876543210', 'Ram Kumar', '26.68', 'TestPhone', 'wa.me'):
                self.assertNotIn(secret, str(response.content))
            self.assertEqual(self.as_role(role).get(ADMIN, {'q': '9876543210'}).data['count'], 0)
            self.post(row, 'file', {'mediaId': row.media.get().pk, 'original': True}, role=role, code=403)
        for role in ('EDITOR', 'SUPER_ADMIN'):
            self.assertIn('9876543210', str(self.detail(row, role).content))

    def test_reporter_limits(self):
        mine, other = self.send(samples.photo()), self.send(description=TEXT + ' और भी बहुत कुछ हुआ')
        self.as_role('EDITOR').patch(f'{ADMIN}{mine.pk}/', {'assignedToId': self.users['REPORTER'].pk}, format='json')
        client = self.as_role('REPORTER')
        self.assertEqual([r['id'] for r in client.get(ADMIN).data['results']], [mine.pk])
        self.assertEqual(client.get(f'{ADMIN}{other.pk}/').status_code, 404)
        self.assertEqual(self.move(mine, 'UNDER_REVIEW', role='REPORTER')['nextStatuses'], ['NEEDS_INFO'])
        self.tick(mine, 'factsClear', role='REPORTER')
        self.tick(mine, 'contactReachable', role='REPORTER', code=400)
        for key in ('contactReachable', 'mediaMatches', 'secondSource'):
            self.tick(mine, key)
        self.tick(mine, 'namesSomeone', 'no')
        self.move(mine, 'VERIFIED', role='REPORTER', code=400)
        self.move(mine, 'REJECTED', role='REPORTER', code=400, reason='SPAM')
        self.move(mine, 'VERIFIED')
        self.post(mine, 'article', {'mediaIds': []}, role='REPORTER', code=403)
        self.assertEqual(self.as_role('REPORTER').post(f'{ADMIN}bulk/', {'ids': [mine.pk], 'action': 'spam'}, format='json').status_code, 403)
        self.assertEqual(self.as_role('EDITOR').delete(f'{ADMIN}{mine.pk}/').status_code, 405)


class ArticleTests(SubmissionCase):
    def test_from_submission_to_published_article(self):
        row = self.send(samples.photo(), samples.photo(color='blue'), samples.video())
        self.post(row, 'article', {'mediaIds': []}, code=400)
        self.verify(row)
        content = self.draft(row)
        self.assertEqual(content.status, 'DRAFT')
        self.assertNotIn('तमकुही', content.title + content.body + content.excerpt)
        self.assertTrue(content.body.startswith('<p></p><img'))
        self.assertEqual(self.post(row, 'article', {'mediaIds': []}, code=201)['id'], content.pk)
        self.assertEqual(self.read(content.image).status_code, 200)
        self.assertNotIn(content.pk, str(self.client.get('/api/news/articles/').content))

        upload = self.publish(content)
        self.assertEqual(upload.call_count, 3)
        self.assertNotIn('/api/submissions/', content.image + content.body + content.extra['videoUrl'])
        self.assertTrue(content.image.startswith('https://res.cloudinary.com/x/image/'))
        row.refresh_from_db()
        self.assertEqual(row.status, 'PUBLISHED')
        self.client.force_authenticate(None)
        article = self.client.get('/api/news/articles/?fromReaders=true').data['results'][0]
        self.assertEqual(article['readerCredit'], 'Citizen reporter')
        self.assertEqual(self.publish(content).call_count, 0)

        self.as_role('EDITOR').post(f'/api/staff/content/{content.pk}/status/', {'action': 'unpublish'}, format='json')
        counts = self.client.get(f'{ADMIN}counts/').data
        self.assertEqual((counts['VERIFIED'], counts['PUBLISHED']), (1, 0))

    def test_uploaded_copy_has_no_location(self):
        row = self.send(samples.photo())
        self.verify(row)
        content = self.draft(row)
        self.assertEqual(len(Image.open(io.BytesIO(b''.join(self.read(content.image).streaming_content))).getexif()), 0)
        sent = {}
        with mock.patch('submissions.workflow.upload_file', side_effect=lambda f, *a: sent.update(data=f.read()) or 'https://res.cloudinary.com/x/a.jpg'):
            self.as_role('EDITOR').post(f'/api/staff/content/{content.pk}/status/', {'action': 'publish'}, format='json')
        self.assertEqual(len(Image.open(io.BytesIO(sent['data'])).getexif()), 0)
        self.assertNotIn(b'TestPhone', sent['data'])

    def test_name_is_shown_only_when_agreed(self):
        for agreed, credit in (('false', 'Citizen reporter'), ('true', 'Ram Kumar')):
            row = self.send(samples.photo(color='green' if agreed == 'true' else 'red'), creditName=agreed)
            self.verify(row)
            self.publish(self.draft(row))
            article = self.client.get('/api/news/articles/?fromReaders=true').data['results'][0]
            self.assertEqual(article['readerCredit'], credit)

    def test_unverified_submission_blocks_publishing(self):
        row = self.send(samples.photo())
        self.verify(row)
        content = self.draft(row)
        self.move(row, 'UNDER_REVIEW')
        self.publish(content, code=400)
        bulk = self.as_role('EDITOR').post('/api/staff/content/bulk/', {'ids': [content.pk], 'action': 'publish'}, format='json').data
        self.assertEqual((bulk['done'], content.status), ([], 'DRAFT'))

    def test_failed_upload_publishes_nothing(self):
        row = self.send(samples.photo())
        self.verify(row)
        content = self.draft(row)
        with mock.patch('submissions.workflow.upload_file', side_effect=OSError):
            self.assertEqual(self.as_role('EDITOR').post(f'/api/staff/content/{content.pk}/status/', {'action': 'publish'}, format='json').status_code, 400)
        content.refresh_from_db()
        row.refresh_from_db()
        self.assertEqual((content.status, row.status), ('DRAFT', 'VERIFIED'))

    def test_scheduled_article(self):
        row = self.send(samples.photo())
        self.verify(row)
        content = self.draft(row)
        self.publish(content, publishedAt=(timezone.now() + timedelta(hours=2)).isoformat())
        self.assertEqual(self.detail(row).data['status'], 'VERIFIED')
        self.move(row, 'REJECTED', code=400, reason='OTHER')
        Content.objects.filter(pk=content.pk).update(publishedAt=timezone.now() - timedelta(minutes=1))
        self.assertEqual(self.as_role('EDITOR').get(f'{ADMIN}counts/').data['PUBLISHED'], 1)
        self.assertTrue(AuditLog.objects.filter(objectId=row.pk, userName='Schedule').exists())


class QualityTests(SubmissionCase):
    # The test entries seen in the admin, word for word.
    JUNK = [
        'Ybbbbnnnnhheehehejejejejeejejej33jejejeej3jejeheehejejhe', 'Lucknow junction lucknow Kuch nahi hai', 'Gghbnnnnnnmnhfffgvbbb',
        'Ghjkjhfssfhjgfffghjjggghbhhhggvb', 'Ghhbxnssnsnsnsnsnsnssnnsnsnsnsjssjsjsjsj', 'Vvsbbsnssnsnsnsnsnsnsnsnsnsnsnssjsjsjsjsjsjjsjssj',
    ]
    REAL = [
        TEXT, 'हमारे गांव में पिछले ग्यारह दिनों से पानी की सप्लाई बंद है, पंचायत कहती है कि मोटर खराब है।',
        'Streetlights on the main market road have been broken for over a month and people feel unsafe at night.',
        'Hamare gaon me pichle teen din se bijli nahi aa rahi hai, bachche padhai nahi kar pa rahe hain.',
        'Dhanyavaad! Krishnanagar ke school ki chhat gir gayi, 3 bachche ghayal hue. Photo bhej raha hoon.',
    ]

    def test_junk_is_flagged_and_real_news_is_not(self):
        for text in self.JUNK:
            self.assertTrue(quality.SPAM_FLAGS & set(quality.text_flags(text)), text)
        for text in self.REAL:
            self.assertFalse(quality.SPAM_FLAGS & set(quality.text_flags(text)), text)

    def test_flagged_items_get_their_own_list_and_are_not_rejected(self):
        junk = self.send(description=self.JUNK[0])
        robot = self.send(website='http://spam.example')
        self.assertEqual((junk.status, junk.isLikelySpam, robot.flags), ('NEW', True, ['robot']))
        client = self.as_role('EDITOR')
        self.assertEqual(client.get(ADMIN, {'tab': 'NEW'}).data['count'], 0)
        self.assertEqual(client.get(ADMIN, {'tab': 'SPAM'}).data['count'], 2)
        client.patch(f'{ADMIN}{robot.pk}/', {'notSpam': True}, format='json')
        self.assertEqual(client.get(ADMIN, {'tab': 'NEW'}).data['count'], 1)

    def test_empty_file_is_flagged(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        self.assertIn('empty_media', self.send(SimpleUploadedFile('a.jpg', b'', 'image/jpeg')).flags)

    def test_repeats_and_duplicates(self):
        first = self.send(samples.photo())
        same = self.send()
        self.assertEqual((same.duplicateOf, 'same_sender' in same.flags), (first, True))
        near = self.send(description=TEXT.replace('तीन', 'चार') + ' कृपया देखें')
        self.assertEqual(near.duplicateOf, first)
        file = self.send(samples.photo(), description=self.REAL[1])
        self.assertEqual(file.duplicateOf, first)
        self.assertIsNone(self.send(description=self.REAL[2]).duplicateOf)

    def test_accusations_are_marked(self):
        for text in ('The officer took a bribe for the road contract', 'प्रधान ने योजना में घोटाला किया है'):
            self.assertIn('accusation', quality.text_flags(text))


class TidyTests(SubmissionCase):
    def test_old_rejected_files_are_deleted_unless_kept(self):
        rows = [self.send(samples.photo(color=c), description=f'{TEXT} {c}') for c in ('red', 'green', 'blue')]
        for row in rows:
            self.move(row, 'REJECTED', reason='OTHER')
        self.as_role('EDITOR').patch(f'{ADMIN}{rows[1].pk}/', {'keepForLegal': True}, format='json')
        NewsSubmission.objects.filter(pk__in=[rows[0].pk, rows[1].pk]).update(rejectedAt=timezone.now() - timedelta(days=91))
        call_command('tidy_submissions', dry_run=True, stdout=StringIO())
        self.assertFalse(SubmissionMedia.objects.filter(deletedAt__isnull=False).exists())
        old = rows[0].media.get()
        storage, name = old.file.storage, old.file.name
        call_command('tidy_submissions', stdout=StringIO())
        self.assertFalse(storage.exists(name))
        self.assertEqual([bool(row.media.get().deletedAt) for row in rows], [True, False, False])
        self.assertTrue(NewsSubmission.objects.filter(pk=rows[0].pk).exists())

    def test_old_public_files_are_moved(self):
        row = self.send()
        url = 'https://res.cloudinary.com/x/image/upload/v1/the-top-interview/submissions/a.jpg'
        SubmissionMedia.objects.create(submission=row, externalUrl=url)
        self.assertIn('public link', str(self.detail(row).data['media'][0]['warnings']))
        answer = mock.MagicMock()
        answer.__enter__.return_value.read.return_value = samples.photo().read()
        with mock.patch('urllib.request.urlopen', return_value=answer), mock.patch('submissions.management.commands.secure_old_media.delete_public_file', return_value=True) as delete:
            call_command('secure_old_media', stdout=StringIO())
            self.assertEqual(row.media.get().externalUrl, url)
            call_command('secure_old_media', apply=True, delete_public=True, stdout=StringIO())
        delete.assert_called_once_with(url)
        item = row.media.get()
        self.assertEqual((item.externalUrl, bool(item.file), bool(item.cleanFile), item.mimeType), ('', True, True, 'image/jpeg'))
