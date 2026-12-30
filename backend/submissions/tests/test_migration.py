from django.apps import apps as all_apps
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase

OLD, NEW = [('submissions', '0001_initial')], [('submissions', '0003_old_statuses')]


class StatusMigrationTests(TransactionTestCase):
    available_apps = [app.name for app in all_apps.get_app_configs()]

    def migrate(self, target):
        MigrationExecutor(connection).migrate(target)
        return MigrationExecutor(connection).loader.project_state(target).apps

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())

    def test_statuses_are_mapped_and_nothing_is_lost(self):
        Old = self.migrate(OLD).get_model('submissions', 'NewsSubmission')
        texts = {
            'PENDING': 'Gghbnnnnnnmnhfffgvbbb', 'REVIEWED': 'The bridge near the market has been closed for a month.',
            'PUBLISHED': 'हमारे गांव में पिछले ग्यारह दिनों से पानी की सप्लाई बंद है और कोई सुनवाई नहीं है।', 'REJECTED': 'Buy cheap phones from our new shop in the city today.',
        }
        for status, text in texts.items():
            Old.objects.create(name=f'N {status}', contact='9', location='L', category='C', description=text, status=status, mediaUrl='https://res.cloudinary.com/x/a.jpg' if status == 'PUBLISHED' else None)
        fields = ('id', 'name', 'contact', 'location', 'category', 'description', 'mediaUrl', 'submittedAt', 'source')
        before = list(Old.objects.order_by('id').values(*fields))

        apps = self.migrate(NEW)
        New = apps.get_model('submissions', 'NewsSubmission')
        self.assertEqual(list(New.objects.order_by('id').values(*fields)), before)
        self.assertEqual(dict(New.objects.values_list('oldStatus', 'status')), {'PENDING': 'NEW', 'REVIEWED': 'UNDER_REVIEW', 'PUBLISHED': 'UNDER_REVIEW', 'REJECTED': 'REJECTED'})
        self.assertTrue(New.objects.get(oldStatus='PENDING').isLikelySpam)
        self.assertFalse(New.objects.get(oldStatus='PUBLISHED').isLikelySpam)
        self.assertTrue(New.objects.get(oldStatus='REJECTED').rejectedAt)
        self.assertEqual(apps.get_model('submissions', 'SubmissionMedia').objects.get().externalUrl, 'https://res.cloudinary.com/x/a.jpg')

        New.objects.filter(oldStatus='PENDING').update(status='REJECTED')
        Old = self.migrate(OLD).get_model('submissions', 'NewsSubmission')
        self.assertEqual(dict(Old.objects.values_list('name', 'status')), {'N PENDING': 'REJECTED', 'N REVIEWED': 'REVIEWED', 'N PUBLISHED': 'PUBLISHED', 'N REJECTED': 'REJECTED'})
