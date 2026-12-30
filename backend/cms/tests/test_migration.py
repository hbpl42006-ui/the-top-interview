import json
from datetime import timedelta
from io import StringIO

from django.apps import apps as all_apps
from django.core.management import call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase
from django.utils import timezone

BEFORE = [('cms', None), ('news', '0002_articletag_alter_newsarticle_tags'), ('core', '0001_initial'), ('media_content', '0001_initial')]
SCHEMA = [('cms', '0001_shared_content'), ('news', '0003_shared_content'), ('core', '0002_shared_content')]
COPIED = [('cms', '0002_copy_stories')]


class CopyStoriesTests(TransactionTestCase):
    """Runs the real migration on rows in the old tables, then undoes it."""
    available_apps = [app.name for app in all_apps.get_app_configs()]  # lets Postgres empty tables that others point to

    def migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return MigrationExecutor(connection).loader.project_state([target for target in targets if target[1]]).apps

    def tearDown(self):
        # Django does not manage this table, so it does not empty it between tests either.
        with connection.cursor() as cursor:
            cursor.execute('DELETE FROM "_ArticleTags"')
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())

    def setUp(self):
        old = self.migrate(BEFORE)
        now = self.now = timezone.now()

        def model(app, name):
            return old.get_model(app, name)
        category = model('core', 'Category').objects.create(id='cat', slug='politics', name='Politics')
        state = model('core', 'State').objects.create(id='st', slug='mp', name='Madhya Pradesh')
        city = model('core', 'City').objects.create(id='city', slug='bhopal', name='Bhopal', state=state)
        tag = model('core', 'Tag').objects.create(id='tag', slug='farmers', name='Farmers')
        reporter = model('news', 'Reporter').objects.create(id='rep', slug='asha', name='Asha')
        self.old_date = now - timedelta(days=400)
        News = model('news', 'NewsArticle')
        dates = {
            'PUBLISHED': self.old_date, 'DRAFT': None, 'UNPUBLISHED': self.old_date, 'SCHEDULED': now + timedelta(days=3),
        }
        for status, date in dates.items():
            News.objects.create(
                id=f'n-{status}', slug=status.lower(), headline='विधानसभा में हंगामा', excerpt='e', body='पहला & पैरा\n\nदूसरा', image='https://x/i.jpg',
                status=status, publishedAt=date, category=category, city=city, reporter=reporter, views=42, readMinutes=7,
                keyPoints=['एक'], factCheck='VERIFIED', isFeatured=True,
            )
        News.objects.create(id='n-missed', slug='missed', headline='h', excerpt='e', body='b', image='i', status='SCHEDULED',
                            publishedAt=now - timedelta(days=1), category=category, reporter=reporter)
        News.objects.create(id='n-future', slug='future', headline='h', excerpt='e', body='b', image='i', status='PUBLISHED',
                            publishedAt=now + timedelta(days=9), category=category, reporter=reporter)
        model('news', 'GroundReport').objects.create(id='g', slug='published', headline='G', excerpt='e', body='b', image='i', mapQuery='Bhopal',
                                                     status='PUBLISHED', publishedAt=self.old_date, city=city, reporter=reporter)
        guest = model('media_content', 'Guest').objects.create(id='guest', slug='v', name='Dr. Verma', designation='Doctor', photo='p')
        model('media_content', 'Interview').objects.create(id='i', slug='iv', topic='Health', excerpt='e', body='b', thumbnail='t', duration='5:00',
                                                           category='Doctors', status='PUBLISHED', publishedAt=self.old_date, guest=guest, reporter=reporter)
        model('news', 'SpecialReport').objects.create(id='s', slug='sp', title='S', dek='d', image='i', location='Bhopal, MP', status='PUBLISHED',
                                                      chapters=[{'title': 'One', 'body': 'Text'}], timeline=[{'date': '2020', 'event': 'x'}], publishedAt=self.old_date)
        model('news', 'Comment').objects.create(id='c', name='Sita', message='m', status='APPROVED', article_id='n-PUBLISHED')
        with connection.cursor() as cursor:
            names = {column.name for column in connection.introspection.get_table_description(cursor, '_ArticleTags')}
            columns = '"A", "B"' if 'A' in names else '"newsarticle_id", "tag_id"'
            cursor.execute(f'INSERT INTO "_ArticleTags" ({columns}) VALUES (%s, %s)', ['n-PUBLISHED', tag.id])

    def test_copy_and_undo(self):
        apps = self.migrate(SCHEMA)
        apps = self.migrate(COPIED)
        Content = apps.get_model('cms', 'Content')
        self.assertEqual(Content.objects.count(), 9)

        story = Content.objects.get(pk='n-PUBLISHED')
        self.assertEqual(
            (story.type, story.slug, story.title, story.status, story.publishedAt, story.views, story.readMinutes, story.isFeatured),
            ('NEWS', 'published', 'विधानसभा में हंगामा', 'PUBLISHED', self.old_date, 42, 7, True),
        )
        self.assertEqual(story.body, '<p>पहला &amp; पैरा</p><p>दूसरा</p>')
        self.assertEqual((story.extra['keyPoints'], story.extra['factCheck']), (['एक'], 'VERIFIED'))
        self.assertEqual((story.category_id, story.reporter_id), ('cat', 'rep'))
        self.assertEqual([link.city_id for link in story.locationLinks.all()], ['city'])
        self.assertEqual([tag.name for tag in story.tags.all()], ['Farmers'])

        def status(pk):
            row = Content.objects.get(pk=pk)
            return row.status, row.publishedAt
        self.assertEqual(status('n-DRAFT'), ('DRAFT', None))
        self.assertEqual(status('n-UNPUBLISHED'), ('ARCHIVED', self.old_date))
        self.assertEqual(status('n-SCHEDULED'), ('PUBLISHED', self.now + timedelta(days=3)))
        self.assertEqual(status('n-missed'), ('DRAFT', None))
        self.assertEqual(status('n-future')[0], 'PUBLISHED')
        self.assertLessEqual(status('n-future')[1], timezone.now())

        interview = Content.objects.get(pk='i')
        self.assertEqual((interview.title, interview.image, interview.category.name), ('Health', 't', 'Interviews'))
        self.assertEqual((interview.extra['guestName'], interview.extra['guestId'], interview.extra['duration']), ('Dr. Verma', 'guest', '5:00'))
        special = Content.objects.get(pk='s')
        self.assertEqual((special.excerpt, special.extra['chapters'][0]['title'], special.extra['locationLabel']), ('d', 'One', 'Bhopal, MP'))
        self.assertEqual(special.locationLinks.get().city_id, 'city')
        self.assertEqual(apps.get_model('news', 'Comment').objects.get().content_id, 'n-PUBLISHED')
        # The old rows are still there.
        self.assertEqual(apps.get_model('news', 'NewsArticle').objects.count(), 6)

        # New work blocks the way back; without it everything returns.
        extra = Content.objects.create(id='new', type='NEWS', slug='new', title='New')
        with self.assertRaises(RuntimeError):
            self.migrate([('cms', '0001_shared_content')])
        extra.delete()
        apps = self.migrate(BEFORE)
        self.assertEqual(apps.get_model('news', 'Comment').objects.get().article_id, 'n-PUBLISHED')
        self.assertEqual(json.dumps(apps.get_model('news', 'NewsArticle').objects.get(pk='n-PUBLISHED').keyPoints), json.dumps(['एक']))


class CleanDemoContentTests(TransactionTestCase):
    available_apps = [app.name for app in all_apps.get_app_configs()]  # lets Postgres empty tables that others point to

    def test_lists_first_and_archives_only_when_asked(self):
        from cms.models import Content
        demo = Content.objects.create(type='NEWS', slug='demo', title='D', status='PUBLISHED', publishedAt=timezone.now(),
                                      image='https://picsum.photos/1', extra={'factCheck': 'VERIFIED'})
        real = Content.objects.create(type='NEWS', slug='real', title='R', status='PUBLISHED', publishedAt=timezone.now(), image='https://res.cloudinary.com/a')
        out = StringIO()
        call_command('clean_demo_content', stdout=out)
        self.assertIn('demo', out.getvalue())
        demo.refresh_from_db()
        self.assertEqual(demo.status, 'PUBLISHED')
        call_command('clean_demo_content', '--apply', stdout=out)
        demo.refresh_from_db()
        real.refresh_from_db()
        self.assertEqual((demo.status, demo.extra, real.status), ('ARCHIVED', {}, 'PUBLISHED'))
