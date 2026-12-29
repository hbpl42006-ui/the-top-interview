import cuid
from django.conf import settings
from django.db import models
from django.utils import timezone

from .storage import private_storage


class SubmissionSource(models.TextChoices):
    PUBLIC_VOICE = "PUBLIC_VOICE", "Public Voice"
    NEWS_TIP = "NEWS_TIP", "News Tip"


class SubmissionStatus(models.TextChoices):
    NEW = "NEW", "New"
    NEEDS_INFO = "NEEDS_INFO", "Needs info"
    UNDER_REVIEW = "UNDER_REVIEW", "Under review"
    VERIFIED = "VERIFIED", "Verified"
    REJECTED = "REJECTED", "Rejected"
    PUBLISHED = "PUBLISHED", "Published"


class RejectReason(models.TextChoices):
    SPAM = "SPAM", "Spam"
    NO_NEWS_VALUE = "NO_NEWS_VALUE", "No news value"
    UNVERIFIABLE = "UNVERIFIABLE", "Cannot be verified"
    ABUSIVE = "ABUSIVE", "Abusive"
    DUPLICATE = "DUPLICATE", "Duplicate"
    OTHER = "OTHER", "Other"


class ScanResult(models.TextChoices):
    NOT_SCANNED = "NOT_SCANNED", "Not scanned"
    CLEAN = "CLEAN", "Clean"
    INFECTED = "INFECTED", "Infected"


class ContactStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    RESOLVED = "RESOLVED", "Resolved"
    SPAM = "SPAM", "Spam"

class NewsletterSubscriber(models.Model):
    id = models.CharField(max_length=30, primary_key=True, default=cuid.cuid)
    email = models.EmailField(unique=True)
    subscribedAt = models.DateTimeField(auto_now_add=True)
    isActive = models.BooleanField(default=True)

    class Meta:
        db_table = 'NewsletterSubscriber'

    def __str__(self):
        return self.email

class NewsSubmission(models.Model):
    """What a reader sent. It is never public: only an article written from it can be."""
    id = models.CharField(max_length=30, primary_key=True, default=cuid.cuid)
    source = models.CharField(max_length=50, choices=SubmissionSource.choices, default=SubmissionSource.PUBLIC_VOICE)
    name = models.CharField(max_length=255)
    contact = models.CharField(max_length=255)
    location = models.CharField(max_length=255)
    category = models.CharField(max_length=255)
    description = models.TextField()
    # Link used before files were stored privately. New files are SubmissionMedia rows.
    mediaUrl = models.CharField(max_length=1024, null=True, blank=True)
    status = models.CharField(max_length=50, choices=SubmissionStatus.choices, default=SubmissionStatus.NEW)
    submittedAt = models.DateTimeField(auto_now_add=True)

    creditName = models.BooleanField(default=False, help_text='The sender agreed to be named in the article')
    consentAt = models.DateTimeField(null=True, blank=True)

    flags = models.JSONField(default=list, blank=True)
    isLikelySpam = models.BooleanField(default=False)
    duplicateOf = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, db_column='duplicateOfId', related_name='duplicates')
    textKey = models.CharField(max_length=64, blank=True)
    ipHash = models.CharField(max_length=64, blank=True, help_text='Keyed hash, cleared after 30 days')

    assignedTo = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, db_column='assignedToId', related_name='assignedSubmissions')
    checklist = models.JSONField(default=dict, blank=True)
    editorNote = models.TextField(blank=True)
    rejectReason = models.CharField(max_length=20, choices=RejectReason.choices, blank=True)
    rejectedAt = models.DateTimeField(null=True, blank=True)
    keepForLegal = models.BooleanField(default=False)
    replyWaiting = models.BooleanField(default=False)
    article = models.OneToOneField('cms.Content', on_delete=models.SET_NULL, null=True, blank=True, db_column='articleId', related_name='submission')
    # The status before the review steps existed, kept so that change can be undone.
    oldStatus = models.CharField(max_length=50, blank=True)

    class Meta:
        db_table = 'NewsSubmission'
        indexes = [
            models.Index(fields=['status', 'submittedAt']),
            models.Index(fields=['textKey'], name='submission_text_idx'),
        ]

    def __str__(self):
        # No name here: this text is copied into the audit log.
        return f"Submission #{self.ref}"

    @property
    def ref(self):
        return self.pk[-6:].upper()


class SubmissionMedia(models.Model):
    id = models.CharField(max_length=30, primary_key=True, default=cuid.cuid)
    submission = models.ForeignKey(NewsSubmission, on_delete=models.CASCADE, db_column='submissionId', related_name='media')
    file = models.FileField(storage=private_storage, upload_to='submissions/original/%Y/%m', max_length=255, blank=True)
    # Same picture or video without camera details and location. The only version that can reach an article.
    cleanFile = models.FileField(storage=private_storage, upload_to='submissions/clean/%Y/%m', max_length=255, blank=True)
    externalUrl = models.CharField(max_length=1024, blank=True, help_text='Old public link, until secure_old_media has moved the file')
    publicUrl = models.CharField(max_length=1024, blank=True, help_text='Cleaned copy used by a published article')
    originalName = models.CharField(max_length=255, blank=True)
    mimeType = models.CharField(max_length=60, blank=True)
    size = models.BigIntegerField(default=0)
    sha256 = models.CharField(max_length=64, blank=True)
    metadata = models.JSONField(default=dict, blank=True, help_text='Camera, date and location. Editors only.')
    scan = models.CharField(max_length=20, choices=ScanResult.choices, default=ScanResult.NOT_SCANNED)
    createdAt = models.DateTimeField(default=timezone.now)
    deletedAt = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'SubmissionMedia'
        ordering = ['createdAt', 'id']
        indexes = [models.Index(fields=['sha256'], name='submission_media_hash_idx')]

    @property
    def is_video(self):
        return self.mimeType.startswith('video/')


class SubmissionMessage(models.Model):
    """What the newsroom asked and what the sender answered."""
    id = models.BigAutoField(primary_key=True)
    submission = models.ForeignKey(NewsSubmission, on_delete=models.CASCADE, db_column='submissionId', related_name='messages')
    fromSender = models.BooleanField(default=False)
    text = models.TextField()
    byName = models.CharField(max_length=255, blank=True)
    emailed = models.BooleanField(default=False)
    createdAt = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'SubmissionMessage'
        ordering = ['createdAt', 'id']


class ContactSubmission(models.Model):
    id = models.CharField(max_length=30, primary_key=True, default=cuid.cuid)
    name = models.CharField(max_length=255)
    email = models.EmailField()
    department = models.CharField(max_length=255)
    message = models.TextField()
    status = models.CharField(max_length=50, choices=ContactStatus.choices, default=ContactStatus.PENDING)
    submittedAt = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ContactSubmission'
        indexes = [
            models.Index(fields=['status', 'submittedAt']),
        ]

    def __str__(self):
        return f"Contact from {self.name}"
