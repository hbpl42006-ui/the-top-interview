from datetime import timedelta

import cuid
from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from submissions.storage import private_storage


# How long a story keeps its place on the home page unless the editor picks an end time.
BREAKING_FOR = timedelta(hours=6)
HERO_FOR = timedelta(hours=12)


class StoryType(models.TextChoices):
    NEWS = 'NEWS', 'News'
    GROUND_REPORT = 'GROUND_REPORT', 'Ground Report'
    INTERVIEW = 'INTERVIEW', 'Interview'
    SPECIAL_REPORT = 'SPECIAL_REPORT', 'Special Report'


class StoryStatus(models.TextChoices):
    DRAFT = 'DRAFT', 'Draft'
    IN_REVIEW = 'IN_REVIEW', 'In review'
    PUBLISHED = 'PUBLISHED', 'Published'
    ARCHIVED = 'ARCHIVED', 'Archived'


class ContentQuerySet(models.QuerySet):
    def live(self):
        """The only rows a reader may see: published, due, and not deleted."""
        return self.filter(status=StoryStatus.PUBLISHED, publishedAt__lte=timezone.now(), deletedAt__isnull=True)

    def scheduled(self):
        return self.filter(status=StoryStatus.PUBLISHED, publishedAt__gt=timezone.now(), deletedAt__isnull=True)

    def owned_by(self, user):
        return self.filter(Q(createdBy=user) | Q(reporter__user=user))


class Content(models.Model):
    """One table for every article-like story. Fields only one type needs live in `extra`."""
    id = models.CharField(max_length=30, primary_key=True, default=cuid.cuid)
    type = models.CharField(max_length=20, choices=StoryType.choices)
    slug = models.CharField(max_length=255)
    title = models.CharField(max_length=512, blank=True)
    titleHi = models.CharField(max_length=512, blank=True)
    excerpt = models.TextField(blank=True)
    body = models.TextField(blank=True, help_text='Sanitized HTML')
    image = models.CharField(max_length=1024, blank=True)
    imageAlt = models.CharField(max_length=300, blank=True)

    category = models.ForeignKey('core.Category', on_delete=models.SET_NULL, null=True, blank=True, db_column='categoryId', related_name='contents')
    locations = models.ManyToManyField('core.City', through='ContentLocation', related_name='contents')
    reporter = models.ForeignKey('news.Reporter', on_delete=models.SET_NULL, null=True, blank=True, db_column='reporterId', related_name='contents')
    tags = models.ManyToManyField('core.Tag', blank=True, related_name='contents')

    status = models.CharField(max_length=20, choices=StoryStatus.choices, default=StoryStatus.DRAFT)
    # A published story with a future date is "scheduled": it goes live by itself at that time.
    publishedAt = models.DateTimeField(null=True, blank=True)
    isBreaking = models.BooleanField(default=False)
    isFeatured = models.BooleanField(default=False)

    metaTitle = models.CharField(max_length=200, blank=True)
    metaDescription = models.CharField(max_length=320, blank=True)
    ogImage = models.CharField(max_length=1024, blank=True)

    # What an editor asked the reporter to change. Emptied when the story is sent again or published.
    reviewNote = models.TextField(blank=True)

    extra = models.JSONField(default=dict, blank=True)
    views = models.IntegerField(default=0)
    readMinutes = models.IntegerField(default=1)

    createdBy = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, db_column='createdById', related_name='contents')
    createdAt = models.DateTimeField(default=timezone.now, editable=False)
    updatedAt = models.DateTimeField(default=timezone.now)
    deletedAt = models.DateTimeField(null=True, blank=True)

    objects = ContentQuerySet.as_manager()

    class Meta:
        db_table = 'Content'
        constraints = [models.UniqueConstraint(fields=['type', 'slug'], name='content_type_slug_unique')]
        indexes = [
            models.Index(fields=['type', 'status', '-publishedAt'], name='content_public_idx'),
            models.Index(fields=['status', '-updatedAt'], name='content_admin_idx'),
        ]

    def __str__(self):
        return self.title or 'Untitled'

    @property
    def is_scheduled(self):
        return self.status == StoryStatus.PUBLISHED and bool(self.publishedAt) and self.publishedAt > timezone.now()

    @property
    def is_live(self):
        return self.status == StoryStatus.PUBLISHED and not self.deletedAt and bool(self.publishedAt) and not self.is_scheduled

    @property
    def display_status(self):
        if self.is_scheduled:
            return 'SCHEDULED'
        return 'NEEDS_INFO' if self.status == StoryStatus.DRAFT and self.reviewNote else self.status

    def _extra_time(self, key):
        value = parse_datetime(str(self.extra.get(key) or ''))
        return value if value and timezone.is_aware(value) else None

    @property
    def breaking_until(self):
        """Six hours from when an editor marked it, or from publishing when that is later."""
        if not self.isBreaking or not self.publishedAt:
            return None
        return max(self._extra_time('breakingAt') or self.publishedAt, self.publishedAt) + BREAKING_FOR

    @property
    def hero_window(self):
        """(start, end) of its turn as the big story, or None."""
        if not self.isFeatured or not self.publishedAt:
            return None
        start = max(self._extra_time('heroFrom') or self.publishedAt, self.publishedAt)
        return start, self._extra_time('heroUntil') or start + HERO_FOR

    @property
    def still_breaking(self):
        """False once the time is over, although the stored switch stays on."""
        return self.isBreaking and not (self.breaking_until and self.breaking_until <= timezone.now())

    @property
    def still_hero(self):
        return self.isFeatured and not (self.hero_window and self.hero_window[1] <= timezone.now())

    @property
    def primary_city(self):
        links = sorted(self.locationLinks.all(), key=lambda link: link.position)
        return links[0].city if links else None

    def is_owned_by(self, user):
        return self.createdBy_id == user.pk or bool(self.reporter and self.reporter.user_id == user.pk)


class ContentLocation(models.Model):
    content = models.ForeignKey(Content, on_delete=models.CASCADE, related_name='locationLinks')
    city = models.ForeignKey('core.City', on_delete=models.CASCADE, related_name='contentLinks')
    # The first location is the one shown on cards.
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = 'ContentLocation'
        ordering = ['position']
        constraints = [models.UniqueConstraint(fields=['content', 'city'], name='content_city_unique')]


class MediaAsset(models.Model):
    """
    A photo in the media library. `url` is the public copy without camera details.
    The original stays in private storage and leaves it only through a signed link.
    """
    id = models.CharField(max_length=30, primary_key=True, default=cuid.cuid)
    url = models.CharField(max_length=1024)
    original = models.FileField(storage=private_storage, upload_to='library/%Y/%m', max_length=255)
    name = models.CharField(max_length=255)
    alt = models.CharField(max_length=300, blank=True)
    mimeType = models.CharField(max_length=40)
    size = models.PositiveIntegerField()
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    uploadedBy = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, db_column='uploadedById', related_name='+')
    createdAt = models.DateTimeField(default=timezone.now)
    # Hidden from the library. The files stay, because stories may use them.
    hiddenAt = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'MediaAsset'
        ordering = ['-createdAt', '-id']
        indexes = [models.Index(fields=['-createdAt'], name='media_recent_idx')]

    def __str__(self):
        return self.name


class AuditLog(models.Model):
    """Who did what in the admin and staff panels. Keeps the name so the entry survives a deleted account."""
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, db_column='userId', related_name='+')
    userName = models.CharField(max_length=255)
    action = models.CharField(max_length=30)
    objectType = models.CharField(max_length=40)
    objectId = models.CharField(max_length=30)
    objectTitle = models.CharField(max_length=512, blank=True)
    detail = models.CharField(max_length=500, blank=True)
    createdAt = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'AuditLog'
        ordering = ['-createdAt', '-id']
        indexes = [
            models.Index(fields=['-createdAt'], name='audit_recent_idx'),
            models.Index(fields=['objectType', 'objectId'], name='audit_object_idx'),
        ]

    def __str__(self):
        return f'{self.userName} {self.action} {self.objectTitle}'
