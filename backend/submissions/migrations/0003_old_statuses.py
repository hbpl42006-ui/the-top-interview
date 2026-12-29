from django.db import migrations
from django.utils import timezone

from submissions import quality

STATUS_MAP = {
    'PENDING': 'NEW',
    'REVIEWED': 'UNDER_REVIEW',
    # These were shown to the public without any check, so they go back to an editor.
    'PUBLISHED': 'UNDER_REVIEW',
    'REJECTED': 'REJECTED',
}


def forwards(apps, schema_editor):
    Submission = apps.get_model('submissions', 'NewsSubmission')
    Media = apps.get_model('submissions', 'SubmissionMedia')
    earlier = []
    for row in Submission.objects.order_by('submittedAt', 'id'):
        row.oldStatus = row.status
        row.status = STATUS_MAP.get(row.status, 'NEW')
        if row.status == 'REJECTED':
            # No reason was recorded at the time. The 90 days start now, not on an unknown date.
            row.rejectReason, row.rejectedAt = 'OTHER', timezone.now()
        row.textKey = quality.text_key(row.description)
        row.flags = quality.text_flags(row.description)
        row.isLikelySpam = bool(quality.SPAM_FLAGS & set(row.flags))
        match = next((other for other in earlier if other.textKey == row.textKey or quality.similarity(other.description, row.description) >= 0.6), None)
        row.duplicateOf_id = match.pk if match else None
        row.save()
        earlier.append(row)
        if row.mediaUrl:
            Media.objects.create(submission=row, externalUrl=row.mediaUrl, createdAt=row.submittedAt)


def backwards(apps, schema_editor):
    Submission = apps.get_model('submissions', 'NewsSubmission')
    undo = {'NEW': 'PENDING', 'NEEDS_INFO': 'REVIEWED', 'UNDER_REVIEW': 'REVIEWED', 'VERIFIED': 'REVIEWED', 'PUBLISHED': 'REVIEWED', 'REJECTED': 'REJECTED'}
    for row in Submission.objects.all():
        untouched = row.oldStatus and STATUS_MAP.get(row.oldStatus) == row.status
        row.status = row.oldStatus if untouched else undo[row.status]
        row.save(update_fields=['status'])


class Migration(migrations.Migration):
    dependencies = [('submissions', '0002_review_workflow')]
    operations = [migrations.RunPython(forwards, backwards)]
