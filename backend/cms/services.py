"""Story workflow: publish checks, status changes, slugs, previews and the audit trail."""
from datetime import timedelta
from zoneinfo import ZoneInfo

from django.core import signing
from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_datetime

from .models import AuditLog, Content, MediaAsset, StoryStatus
from .text import html_to_text, make_slug

NEWSROOM_ZONE = ZoneInfo('Asia/Kolkata')
PREVIEW_SALT = 'cms.preview'
PREVIEW_MAX_AGE = 60 * 60 * 2
AUTOSAVE_WINDOW = timedelta(minutes=30)


class WorkflowError(Exception):
    def __init__(self, message, missing=None):
        super().__init__(message)
        self.message = message
        self.missing = missing or []


def log(user, action, obj, title=None, detail='', object_type=None):
    object_type = object_type or type(obj).__name__
    # Names of people who sent news stay out of the log, because more people can read it.
    name = '' if object_type == 'NewsSubmission' else getattr(obj, 'name', '')
    title = (title if title is not None else name or str(obj))[:512]
    now = timezone.now()
    if action == 'edited':
        # Autosave runs every few seconds; keep one entry per editing session.
        recent = AuditLog.objects.filter(
            user=user, objectType=object_type, objectId=obj.pk, createdAt__gte=now - AUTOSAVE_WINDOW,
        ).first()
        if recent and recent.action in ('edited', 'created'):
            recent.createdAt = now
            recent.objectTitle = title
            recent.save(update_fields=['createdAt', 'objectTitle'])
            return recent
    return AuditLog.objects.create(
        user=user, userName=user.name or user.email, action=action, objectType=object_type,
        objectId=obj.pk, objectTitle=title, detail=detail[:500], createdAt=now,
    )


def publish_checks(content):
    """The checklist shown beside the editor. Only `required` items block publishing."""
    chapters = content.extra.get('chapters') or []
    checks = [
        ('title', 'Title', bool(content.title.strip()), True),
        ('body', 'Story text', bool(html_to_text(content.body)) or bool(chapters), True),
        ('excerpt', 'Short summary', len(content.excerpt.strip()) >= 10, True),
        ('image', 'Cover image', bool(content.image), True),
        ('imageAlt', 'Image description (alt text)', bool(content.imageAlt.strip()), True),
        ('category', 'Category', bool(content.category_id), True),
        ('metaDescription', 'Search description', bool(content.metaDescription.strip()), False),
        ('reporter', 'Reporter name', bool(content.reporter_id), False),
        ('locations', 'Location', content.locationLinks.exists(), False),
    ]
    if content.type == 'INTERVIEW':
        checks.insert(1, ('guestName', 'Guest name', bool((content.extra.get('guestName') or '').strip()), True))
    return [{'key': key, 'label': label, 'done': done, 'required': required} for key, label, done, required in checks]


def missing_requirements(content):
    return [check for check in publish_checks(content) if check['required'] and not check['done']]


def ensure_publishable(content):
    missing = missing_requirements(content)
    if missing:
        raise WorkflowError('Before publishing, add: ' + ', '.join(c['label'].lower() for c in missing) + '.', missing)


# action -> (statuses it can start from, resulting status, word for the audit log)
TRANSITIONS = {
    'submit': ({'DRAFT'}, StoryStatus.IN_REVIEW, 'submitted for review'),
    'withdraw': ({'IN_REVIEW'}, StoryStatus.DRAFT, 'returned to draft'),
    'publish': ({'DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'}, StoryStatus.PUBLISHED, 'published'),
    'unpublish': ({'PUBLISHED', 'ARCHIVED'}, StoryStatus.DRAFT, 'unpublished'),
    'archive': ({'DRAFT', 'IN_REVIEW', 'PUBLISHED'}, StoryStatus.ARCHIVED, 'archived'),
}
REPORTER_ACTIONS = {'submit', 'withdraw'}


@transaction.atomic
def change_status(content, action, user, publish_at=None, note=''):
    from submissions.workflow import check_article, mark_published, publish_files  # it imports this module too
    allowed_from, target, word = TRANSITIONS[action]
    if content.deletedAt:
        raise WorkflowError('This story is in the trash. Restore it first.')
    if content.status not in allowed_from:
        raise WorkflowError(f'A story that is {content.get_status_display().lower()} cannot be {word}.')
    now = timezone.now()
    if action == 'submit' and not content.title.strip():
        raise WorkflowError('Add a title before sending this for review.')
    if action == 'publish':
        ensure_publishable(content)
        check_article(content)
        publish_files(content)
        # A description written in the story is useful the next time someone picks this photo.
        MediaAsset.objects.filter(url=content.image, alt='').update(alt=content.imageAlt)
        was_scheduled = content.is_scheduled
        if publish_at:
            content.publishedAt = publish_at
        elif not content.publishedAt or was_scheduled or content.publishedAt > now:
            content.publishedAt = now
        if content.is_scheduled or content.publishedAt > now:
            word = 'scheduled'
    content.status = target
    content.reviewNote = note if action == 'withdraw' else ''
    if content.reviewNote:
        word = 'asked for changes to'
    content.updatedAt = now
    content.save(update_fields=['status', 'reviewNote', 'publishedAt', 'updatedAt', 'image', 'ogImage', 'body', 'extra'])
    detail = f"For {content.publishedAt.astimezone(NEWSROOM_ZONE):%d %b %Y, %I:%M %p}" if word == 'scheduled' else ''
    log(user, word, content, detail=detail)
    submission = getattr(content, 'submission', None)
    if submission and submission.status == 'VERIFIED' and content.is_live:
        mark_published(submission, user)
    return content


def set_breaking(content, on):
    """Marking it again after the time is over starts a new six hours."""
    if on and not content.still_breaking:
        content.extra = {**content.extra, 'breakingAt': timezone.now().isoformat()}
    content.isBreaking = on


def set_hero(content, on):
    """`extra` may already hold the times the editor chose; an end that has passed belongs to an earlier turn."""
    was_hero = content.still_hero
    content.isFeatured = on
    if on and (not was_hero or not content.still_hero):
        times = {key: content.extra.get(key) for key in ('heroFrom', 'heroUntil')}
        content.extra = {k: v for k, v in content.extra.items() if k not in times}
        end = parse_datetime(str(times['heroUntil'] or ''))
        if end and end > timezone.now():
            content.extra.update({k: v for k, v in times.items() if v})
        elif content.is_live:
            content.extra['heroFrom'] = timezone.now().isoformat()


def slug_taken(story_type, slug, exclude_id=None):
    return Content.objects.filter(type=story_type, slug=slug).exclude(pk=exclude_id).exists()


def unique_slug(story_type, source, content_id):
    base = make_slug(source) or f'story-{content_id[-8:]}'
    slug, number = base, 2
    while slug_taken(story_type, slug, content_id):
        slug = f'{base}-{number}'
        number += 1
    return slug


def preview_token(content):
    return signing.dumps(content.pk, salt=PREVIEW_SALT)


def content_from_preview_token(token):
    """Raises signing.BadSignature for a changed or expired token."""
    content_id = signing.loads(token, salt=PREVIEW_SALT, max_age=PREVIEW_MAX_AGE)
    return Content.objects.filter(pk=content_id, deletedAt__isnull=True).first()
