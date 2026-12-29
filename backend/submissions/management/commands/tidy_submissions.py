from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from cms.models import AuditLog
from core.cloudinary_uploads import delete_public_file
from submissions import media as files
from submissions import workflow
from submissions.models import NewsSubmission, SubmissionMedia, SubmissionStatus

KEEP_DAYS = 90
KEEP_IP_DAYS = 30


class Command(BaseCommand):
    help = f'Run once a day. Deletes files of submissions rejected {KEEP_DAYS} days ago, unless they are kept for legal reasons.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Only show what would be deleted.')

    def handle(self, *args, **options):
        now = timezone.now()
        old = SubmissionMedia.objects.filter(
            submission__status=SubmissionStatus.REJECTED, submission__keepForLegal=False,
            submission__rejectedAt__lte=now - timedelta(days=KEEP_DAYS), deletedAt__isnull=True,
        ).select_related('submission')
        if options['dry_run']:
            self.stdout.write(f'{old.count()} files would be deleted.')
            return
        workflow.sync_published()
        deleted = 0
        for row in old:
            if row.externalUrl and not delete_public_file(row.externalUrl):
                self.stdout.write(self.style.ERROR(f'{row.submission}: the public file could not be removed, trying again tomorrow'))
                continue
            NewsSubmission.objects.filter(pk=row.submission_id, mediaUrl=row.externalUrl or None).update(mediaUrl=None)
            files.erase(row)
            AuditLog.objects.create(
                userName='Schedule', action='deleted a file from', objectType='NewsSubmission', objectId=row.submission_id,
                objectTitle=str(row.submission), detail=f'Rejected more than {KEEP_DAYS} days ago',
            )
            deleted += 1
        NewsSubmission.objects.filter(submittedAt__lt=now - timedelta(days=KEEP_IP_DAYS)).exclude(ipHash='').update(ipHash='')
        self.stdout.write(f'{deleted} files deleted.')
