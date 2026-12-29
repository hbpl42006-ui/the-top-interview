"""The review steps between a reader's message and a published article."""
import html
import re

from django.conf import settings
from django.core import signing
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.mail import EmailMessage
from django.core.validators import validate_email
from django.db import transaction
from django.utils import timezone

from cms import permissions as perms
from cms.models import AuditLog, Content, ContentLocation
from cms.services import WorkflowError, log, unique_slug
from core.cloudinary_uploads import upload_file
from core.models import City

from . import media as files
from .models import NewsSubmission, RejectReason, SubmissionMedia, SubmissionMessage, SubmissionStatus as S

# status -> statuses a person may choose next. PUBLISHED is never here: only publishing the article sets it.
NEXT = {
    S.NEW: [S.UNDER_REVIEW, S.NEEDS_INFO, S.REJECTED],
    S.NEEDS_INFO: [S.UNDER_REVIEW, S.REJECTED],
    S.UNDER_REVIEW: [S.VERIFIED, S.NEEDS_INFO, S.REJECTED],
    S.VERIFIED: [S.UNDER_REVIEW, S.REJECTED],
    S.REJECTED: [S.UNDER_REVIEW],
    S.PUBLISHED: [],
}

CHECKLIST = [
    {'key': 'contactReachable', 'label': 'We know who sent this and could reach them', 'editorOnly': True},
    {'key': 'factsClear', 'label': 'There is a date, a place and a clear description'},
    {'key': 'mediaMatches', 'label': 'There is at least one photo or video, and it matches the claim'},
    {'key': 'secondSource', 'label': 'A second source or an official statement confirms the facts'},
    {'key': 'rightOfReply', 'label': 'Right of reply sought', 'hint': 'The person or organisation was asked for their side', 'ifNamed': True},
    {'key': 'seniorReviewed', 'label': 'Reviewed by senior editor', 'hint': 'Only an Admin or Super Admin can tick this', 'ifNamed': True, 'seniorOnly': True},
]
ITEMS = {item['key']: item for item in CHECKLIST}
NAMED = 'namesSomeone'  # "yes" or "no": does it accuse a named person or an organisation?

REPLY_SALT = 'submission-reply'
REPLY_SECONDS = 14 * 24 * 3600


def may_set(user, status):
    if status == S.VERIFIED:
        return perms.has_cap(user, perms.SUBMISSIONS_VERIFY)
    if status == S.REJECTED:
        return perms.has_cap(user, perms.SUBMISSIONS_ALL)
    return perms.has_cap(user, perms.SUBMISSIONS)


def next_statuses(submission, user):
    return [status for status in NEXT[submission.status] if may_set(user, status)]


def missing_checks(submission):
    """Labels of what still has to be ticked before this counts as verified."""
    done = submission.checklist
    named = done.get(NAMED, {}).get('value')
    missing = [item['label'] for item in CHECKLIST if not done.get(item['key'], {}).get('value') and (named == 'yes' or not item.get('ifNamed'))]
    if named not in ('yes', 'no'):
        missing.append('Say whether it accuses a named person or organisation')
    return missing


def set_check(submission, user, key, value):
    if submission.status != S.UNDER_REVIEW:
        raise WorkflowError('Start the review first. The checklist can only be changed while a submission is under review.')
    if key == NAMED:
        if value not in ('yes', 'no'):
            raise WorkflowError('Choose yes or no.')
        label = 'Accuses a named person or organisation'
    else:
        item = ITEMS.get(key)
        if not item or not isinstance(value, bool):
            raise WorkflowError('Unknown checklist item.')
        if item.get('editorOnly') and not perms.has_cap(user, perms.SUBMISSIONS_VERIFY):
            raise WorkflowError('Only an editor can tick this, because reporters do not see contact details.')
        if item.get('seniorOnly') and not perms.has_cap(user, perms.SUBMISSIONS_SENIOR):
            raise WorkflowError('Only an Admin or Super Admin can tick this.')
        if key == 'mediaMatches' and value and not submission.media.filter(deletedAt__isnull=True).exists():
            raise WorkflowError('There is no photo or video yet. Ask the sender for one first.')
        label = item['label']
    submission.checklist = {**submission.checklist, key: {'value': value, 'by': user.name or user.email, 'at': timezone.now().isoformat()}}
    submission.save(update_fields=['checklist'])
    answer = value if isinstance(value, str) else 'ticked' if value else 'unticked'
    log(user, 'checked', submission, detail=f'{label}: {answer}')


# Writing to the sender

def email_address(submission):
    try:
        validate_email(submission.contact.strip())
    except Exception:
        return ''
    return submission.contact.strip()


def phone_number(submission):
    """The number for a WhatsApp or call link, with India's code when none was typed."""
    if '@' in submission.contact:
        return ''
    digits = re.sub(r'\D', '', submission.contact).lstrip('0')
    if len(digits) == 10:
        return f'91{digits}'
    return digits if 11 <= len(digits) <= 15 else ''


def reply_link(submission):
    return f'{settings.SITE_URL}/public-voice/reply?t={signing.dumps(submission.pk, salt=REPLY_SALT)}'


def submission_from_reply_token(token):
    try:
        pk = signing.loads(token, salt=REPLY_SALT, max_age=REPLY_SECONDS)
    except signing.BadSignature:
        return None
    return NewsSubmission.objects.filter(pk=pk, status=S.NEEDS_INFO).first()


def full_message(submission, text, ask):
    lines = ['नमस्ते / Hello,', text]
    if ask:
        lines.append(f'जवाब देने या फोटो भेजने के लिए / To answer or send photos:\n{reply_link(submission)}')
    lines.append('The Top Interview')
    return '\n\n'.join(lines)


def write_to_sender(submission, user, text, ask):
    """Emails the sender when that is possible. Otherwise the message waits for the editor to send it on WhatsApp."""
    sent = False
    address = email_address(submission)
    if address and settings.EMAIL_HOST:
        try:
            sent = bool(EmailMessage('आपकी खबर के बारे में / About the news you sent', full_message(submission, text, ask), to=[address]).send())
        except Exception:  # a mail problem must not undo the editor's decision
            sent = False
    return SubmissionMessage.objects.create(submission=submission, text=text, byName=user.name or user.email, emailed=sent)


# Status changes

@transaction.atomic
def change_status(submission, target, user, reason='', message=''):
    submission = NewsSubmission.objects.select_for_update().get(pk=submission.pk)
    if target not in NEXT[submission.status]:
        if target == S.PUBLISHED:
            raise WorkflowError('A submission is published only by publishing the article made from it.')
        raise WorkflowError(f'A submission that is "{submission.get_status_display()}" cannot be moved there.')
    if not may_set(user, target):
        raise WorkflowError('Your role cannot do this.')
    message = message.strip()[:2000]
    if target == S.NEEDS_INFO and len(message) < 5:
        raise WorkflowError('Write what you need from the sender.')
    if target == S.REJECTED and reason not in RejectReason.values:
        raise WorkflowError('Choose a reason for rejecting this.')
    if target == S.VERIFIED:
        missing = missing_checks(submission)
        if missing:
            raise WorkflowError('Before marking this as verified: ' + '; '.join(missing) + '.', missing)
    if submission.status == S.VERIFIED and submission.article and submission.article.status == 'PUBLISHED' and not submission.article.deletedAt:
        raise WorkflowError('The article is published or scheduled. Take it off the website first.')

    before = submission.get_status_display()
    submission.status = target
    submission.replyWaiting = False
    submission.rejectReason = reason if target == S.REJECTED else ''
    submission.rejectedAt = timezone.now() if target == S.REJECTED else None
    submission.save(update_fields=['status', 'replyWaiting', 'rejectReason', 'rejectedAt'])
    if message and target in (S.NEEDS_INFO, S.REJECTED):
        write_to_sender(submission, user, message, ask=target == S.NEEDS_INFO)
    detail = f'{before} to {submission.get_status_display()}'
    if submission.rejectReason:
        detail += f'. Reason: {submission.get_rejectReason_display()}'
    log(user, 'changed status of', submission, detail=detail)
    return submission


def mark_published(submission, user=None):
    submission.status = S.PUBLISHED
    submission.save(update_fields=['status'])
    if user:
        log(user, 'changed status of', submission, detail='Verified to Published')
    else:
        AuditLog.objects.create(userName='Schedule', action='changed status of', objectType='NewsSubmission', objectId=submission.pk, objectTitle=str(submission), detail='Verified to Published')


def sync_published():
    """
    Keeps submissions in step with their articles, each time someone looks: a scheduled article goes
    live by itself, and an article that was taken off the website makes its submission Verified again.
    """
    live = Content.objects.live()
    for submission in NewsSubmission.objects.filter(status=S.VERIFIED, article__in=live):
        mark_published(submission)
    for submission in NewsSubmission.objects.filter(status=S.PUBLISHED).exclude(article__in=live):
        submission.status = S.VERIFIED
        submission.save(update_fields=['status'])
        AuditLog.objects.create(
            userName='Website', action='changed status of', objectType='NewsSubmission', objectId=submission.pk,
            objectTitle=str(submission), detail='Published to Verified, because the article is no longer on the website',
        )


# The article

DRAFT_LINK = re.compile(r'https?://[^\s"\'<>]+/api/submissions/media/([\w:.\-]+)/?')


@transaction.atomic
def create_article(submission, user, media_ids, media_url):
    """
    Starts a draft for the editor to write. The sender's text is not copied. Photos and videos
    are linked as cleaned private copies, and become public files only when the article is published.
    """
    submission = NewsSubmission.objects.select_for_update().get(pk=submission.pk)
    if submission.status != S.VERIFIED:
        raise WorkflowError('Finish the checklist and mark this as verified first.')
    if submission.article and not submission.article.deletedAt:
        return submission.article
    chosen = [m for m in submission.media.filter(deletedAt__isnull=True).exclude(cleanFile='') if m.pk in media_ids]
    photos = [media_url(m) for m in chosen if not m.is_video]
    videos = [media_url(m) for m in chosen if m.is_video]
    content = Content(type='NEWS', createdBy=user, image=photos[0] if photos else '')
    content.slug = unique_slug('NEWS', '', content.pk)
    # Empty lines around the photos, so there is a place to start writing.
    pictures = ''.join(f'<img src="{html.escape(url)}" alt=""><p></p>' for url in photos[1:])
    content.body = f'<p></p>{pictures}' if pictures else ''
    content.extra = {'locationLabel': submission.location, **({'videoUrl': videos[0]} if videos else {})}
    content.reporter = getattr(submission.assignedTo or user, 'reporterProfile', None) or getattr(user, 'reporterProfile', None)
    content.save()
    city = City.objects.filter(name__iexact=submission.location.split(',')[0].strip()).first()
    if city:
        ContentLocation.objects.create(content=content, city=city)
    submission.article = content
    submission.save(update_fields=['article'])
    log(user, 'created', content, title='Untitled', detail=f'From {submission}')
    log(user, 'started an article from', submission)
    return content


def check_article(content):
    """Blocks publishing while the submission behind an article is not verified."""
    submission = getattr(content, 'submission', None)
    if not submission:
        return
    missing = missing_checks(submission)
    if submission.status not in (S.VERIFIED, S.PUBLISHED) or missing:
        raise WorkflowError('This article comes from a reader submission that is not verified yet. Finish its checklist first.', missing)


def publish_files(content):
    """Uploads the cleaned copies this article really uses and points the article to them. True when something changed."""
    changed = False

    def public(match):
        nonlocal changed
        found = files.media_from_token(match[1])
        if not found:
            raise WorkflowError('A photo or video in this article is no longer available. Remove it and add it again.')
        item = found[0]
        if not item.publicUrl:
            with item.cleanFile.open('rb') as source:
                upload = SimpleUploadedFile(item.cleanFile.name.rsplit('/', 1)[-1], source.read())
            try:
                item.publicUrl = upload_file(upload, 'news', 'video' if item.is_video else 'image')
            except Exception as error:
                raise WorkflowError('The photos could not be copied to the website. Nothing was published. Try again in a moment.') from error
            item.save(update_fields=['publicUrl'])
        changed = True
        return item.publicUrl

    for field in ('image', 'ogImage', 'body'):
        value = getattr(content, field)
        if '/api/submissions/media/' in value:
            setattr(content, field, DRAFT_LINK.sub(public, value))
    video = content.extra.get('videoUrl') or ''
    if '/api/submissions/media/' in video:
        content.extra = {**content.extra, 'videoUrl': DRAFT_LINK.sub(public, video)}
    return changed


def public_credit(submission):
    return submission.name if submission.creditName else 'Citizen reporter'
