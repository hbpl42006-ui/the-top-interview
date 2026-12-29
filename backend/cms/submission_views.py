"""The admin side of reader submissions: list, review page, checklist, files and the step to an article."""
import re
from urllib.parse import quote

from django.db.models import Count, Q
from django.urls import reverse
from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from accounts.models import User, UserRole
from submissions import media as files
from submissions import workflow
from submissions.models import NewsSubmission, RejectReason, ScanResult, SubmissionMedia, SubmissionStatus
from submissions.quality import FLAG_LABELS

from . import permissions as perms
from . import services
from .models import AuditLog
from .serializers import AuditLogSerializer
from .text import make_slug

LARGE_FILE = 15 * 1024 * 1024


def sees_contact(user):
    return perms.has_cap(user, perms.SUBMISSIONS_VERIFY)


def file_url(request, token):
    return request.build_absolute_uri(reverse('submission-media', args=[token]))


def suggested_name(submission, media, number):
    """For example 2026-12-20_road_gorakhpur.jpg"""
    parts = [f'{timezone.localtime(submission.submittedAt, services.NEWSROOM_ZONE):%Y-%m-%d}']
    parts += [make_slug(re.split(r'[/,]', text)[0]) for text in (submission.category, submission.location)]
    extension = files.EXTENSIONS.get(media.mimeType) or ('mp4' if '/video/' in media.externalUrl else 'jpg')
    return '_'.join(part for part in parts if part) + (f'_{number}' if number > 1 else '') + f'.{extension}'


class MediaSerializer(serializers.ModelSerializer):
    previewUrl = serializers.SerializerMethodField()
    isVideo = serializers.SerializerMethodField()
    downloadName = serializers.SerializerMethodField()
    warnings = serializers.SerializerMethodField()
    metadata = serializers.SerializerMethodField()
    canUse = serializers.SerializerMethodField()
    isOldLink = serializers.SerializerMethodField()

    class Meta:
        model = SubmissionMedia
        fields = (
            'id', 'mimeType', 'size', 'createdAt', 'deletedAt', 'scan', 'previewUrl', 'isVideo', 'downloadName', 'warnings',
            'metadata', 'canUse', 'isOldLink',
        )

    def get_previewUrl(self, obj):
        # The page shows the cleaned copy. Opening the original is a separate step that is logged.
        return file_url(self.context['request'], files.link_token(obj)) if obj.cleanFile and not obj.deletedAt else None

    def get_isVideo(self, obj):
        return obj.is_video or '/video/' in obj.externalUrl

    def get_downloadName(self, obj):
        return suggested_name(obj.submission, obj, self.context['numbers'].get(obj.pk, 1))

    def get_warnings(self, obj):
        if obj.deletedAt:
            return []
        warnings = []
        if obj.scan == ScanResult.INFECTED:
            warnings.append('The virus scan found a problem. This file cannot be opened or downloaded.')
        elif obj.scan == ScanResult.NOT_SCANNED:
            warnings.append('Not checked for viruses.')
        if obj.externalUrl:
            warnings.append('Old file on a public link. Anyone who has the link can open it.')
            if not obj.mimeType:
                warnings.append('The file type was never checked.')
        if obj.size > LARGE_FILE:
            warnings.append('Large file. It may load slowly.')
        if obj.metadata.get('hiddenTrack'):
            warnings.append('This video has a hidden data track that may record places. Save a new copy from a video app before using it.')
        return warnings

    def get_metadata(self, obj):
        # Dates and places from the camera can identify the sender, so only editors see them.
        return obj.metadata if sees_contact(self.context['request'].user) else {}

    def get_canUse(self, obj):
        return bool(obj.cleanFile) and not obj.deletedAt

    def get_isOldLink(self, obj):
        return bool(obj.externalUrl)


class SubmissionListSerializer(serializers.ModelSerializer):
    preview = serializers.SerializerMethodField()
    flags = serializers.SerializerMethodField()
    mediaCount = serializers.IntegerField(read_only=True)
    duplicateOf = serializers.SerializerMethodField()
    assignedTo = serializers.SerializerMethodField()
    wasPublic = serializers.SerializerMethodField()

    class Meta:
        model = NewsSubmission
        fields = (
            'id', 'ref', 'source', 'preview', 'location', 'category', 'status', 'submittedAt', 'flags', 'isLikelySpam',
            'duplicateOf', 'assignedTo', 'mediaCount', 'replyWaiting', 'wasPublic', 'rejectReason',
        )

    def get_preview(self, obj):
        return ' '.join(obj.description.split())[:180]

    def get_flags(self, obj):
        return [{'key': key, 'label': FLAG_LABELS.get(key, key)} for key in obj.flags]

    def get_duplicateOf(self, obj):
        return {'id': obj.duplicateOf_id, 'ref': obj.duplicateOf_id[-6:].upper()} if obj.duplicateOf_id else None

    def get_assignedTo(self, obj):
        return {'id': obj.assignedTo_id, 'name': obj.assignedTo.name or obj.assignedTo.email} if obj.assignedTo_id else None

    def get_wasPublic(self, obj):
        return obj.oldStatus == 'PUBLISHED'


class SubmissionSerializer(SubmissionListSerializer):
    sender = serializers.SerializerMethodField()
    media = serializers.SerializerMethodField()
    checklist = serializers.SerializerMethodField()
    missing = serializers.SerializerMethodField()
    nextStatuses = serializers.SerializerMethodField()
    messages = serializers.SerializerMethodField()
    article = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()
    canVerify = serializers.SerializerMethodField()
    mediaCount = serializers.SerializerMethodField()

    class Meta(SubmissionListSerializer.Meta):
        fields = SubmissionListSerializer.Meta.fields + (
            'description', 'creditName', 'consentAt', 'editorNote', 'keepForLegal', 'sender', 'media', 'checklist',
            'missing', 'nextStatuses', 'messages', 'article', 'history', 'canVerify',
        )

    @property
    def user(self):
        return self.context['request'].user

    def get_sender(self, obj):
        if not sees_contact(self.user):
            return {'name': obj.name if obj.creditName else 'Anonymous', 'contact': None}
        phone = workflow.phone_number(obj)
        return {
            'name': obj.name, 'contact': obj.contact, 'email': workflow.email_address(obj), 'phone': f'+{phone}' if phone else '',
            'whatsapp': f'https://wa.me/{phone}' if phone else '',
        }

    def get_media(self, obj):
        rows = list(obj.media.all())
        for row in rows:
            row.submission = obj
        numbers = {row.pk: number for number, row in enumerate(rows, 1)}
        return MediaSerializer(rows, many=True, context={**self.context, 'numbers': numbers}).data

    def get_mediaCount(self, obj):
        return sum(1 for row in obj.media.all() if not row.deletedAt)

    def get_checklist(self, obj):
        items = []
        for item in workflow.CHECKLIST:
            saved = obj.checklist.get(item['key'], {})
            can_tick = not (
                (item.get('editorOnly') and not perms.has_cap(self.user, perms.SUBMISSIONS_VERIFY))
                or (item.get('seniorOnly') and not perms.has_cap(self.user, perms.SUBMISSIONS_SENIOR))
            )
            items.append({
                'key': item['key'], 'label': item['label'], 'hint': item.get('hint', ''), 'ifNamed': bool(item.get('ifNamed')),
                'done': bool(saved.get('value')), 'by': saved.get('by', ''), 'at': saved.get('at'), 'canTick': can_tick,
            })
        return {'items': items, 'namesSomeone': obj.checklist.get(workflow.NAMED, {}).get('value', '')}

    def get_missing(self, obj):
        return workflow.missing_checks(obj)

    def get_nextStatuses(self, obj):
        return workflow.next_statuses(obj, self.user)

    def get_messages(self, obj):
        rows = []
        phone = workflow.phone_number(obj) if sees_contact(self.user) else ''
        for row in obj.messages.all():
            link = ''
            if phone and not row.fromSender:
                link = f'https://wa.me/{phone}?text={quote(workflow.full_message(obj, row.text, ask=obj.status == SubmissionStatus.NEEDS_INFO))}'
            rows.append({
                'id': row.pk, 'fromSender': row.fromSender, 'text': row.text, 'by': row.byName, 'emailed': row.emailed,
                'createdAt': row.createdAt, 'whatsapp': link,
            })
        return rows

    def get_article(self, obj):
        article = obj.article
        if not article or article.deletedAt:
            return None
        return {'id': article.pk, 'title': article.title, 'displayStatus': article.display_status}

    def get_history(self, obj):
        return AuditLogSerializer(AuditLog.objects.filter(objectType='NewsSubmission', objectId=obj.pk)[:40], many=True).data

    def get_canVerify(self, obj):
        return perms.has_cap(self.user, perms.SUBMISSIONS_VERIFY)


class SubmissionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Reporters work on submissions assigned to them, without contact details. Nothing here can be deleted."""
    permission_classes = [perms.requires(perms.SUBMISSIONS)]
    filter_backends = []
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    @property
    def paginator(self):
        from .views import AdminPagination
        if not hasattr(self, '_paginator'):
            self._paginator = AdminPagination()
        return self._paginator

    def get_serializer_class(self):
        return SubmissionListSerializer if self.action == 'list' else SubmissionSerializer

    def visible(self):
        queryset = NewsSubmission.objects.select_related('assignedTo', 'article')
        if not perms.has_cap(self.request.user, perms.SUBMISSIONS_ALL):
            queryset = queryset.filter(assignedTo=self.request.user)
        return queryset

    def get_queryset(self):
        queryset = self.visible()
        if self.action != 'list':
            return queryset.prefetch_related('media', 'messages')
        workflow.sync_published()
        params = self.request.query_params
        tab = params.get('tab', '')
        if tab == 'SPAM':
            queryset = queryset.filter(status=SubmissionStatus.NEW, isLikelySpam=True)
        elif tab == SubmissionStatus.NEW:
            queryset = queryset.filter(status=SubmissionStatus.NEW, isLikelySpam=False)
        elif tab in SubmissionStatus.values:
            queryset = queryset.filter(status=tab)
        search = params.get('q', '').strip()
        if search:
            match = Q(description__icontains=search) | Q(location__icontains=search) | Q(category__icontains=search) | Q(id__iendswith=search.lstrip('#'))
            if sees_contact(self.request.user):
                match |= Q(name__icontains=search) | Q(contact__icontains=search)
            queryset = queryset.filter(match)
        return queryset.annotate(mediaCount=Count('media', filter=Q(media__deletedAt__isnull=True))).order_by('-submittedAt', 'id')

    def answer(self, submission):
        return Response(SubmissionSerializer(self.get_queryset().get(pk=submission.pk), context=self.get_serializer_context()).data)

    def need(self, capability, message):
        if not perms.has_cap(self.request.user, capability):
            raise PermissionDenied(message)

    def partial_update(self, request, pk=None):
        submission = self.get_object()
        data, user, changed = request.data, request.user, []
        if 'editorNote' in data:
            submission.editorNote = str(data['editorNote'] or '')[:5000]
            changed.append('note')
        if 'keepForLegal' in data:
            self.need(perms.SUBMISSIONS_VERIFY, 'Only an editor can change this.')
            submission.keepForLegal = data['keepForLegal'] is True
            changed.append('keep for legal: ' + ('on' if submission.keepForLegal else 'off'))
        if data.get('notSpam'):
            self.need(perms.SUBMISSIONS_ALL, 'Only an editor can change this.')
            submission.isLikelySpam = False
            changed.append('not spam')
        if 'assignedToId' in data:
            self.need(perms.SUBMISSIONS_VERIFY, 'Only an editor can assign submissions.')
            submission.assignedTo = self.read_assignee(data['assignedToId'])
            changed.append(f'assigned to {submission.assignedTo.name or "a reporter"}' if submission.assignedTo else 'assigned to nobody')
        if not changed:
            raise ValidationError({'detail': 'Nothing to change.'})
        submission.save(update_fields=['editorNote', 'keepForLegal', 'isLikelySpam', 'assignedTo'])
        services.log(user, 'updated', submission, detail=', '.join(changed))
        return self.answer(submission)

    def assignees_queryset(self):
        return User.objects.filter(is_active=True, role__in=[UserRole.REPORTER, UserRole.EDITOR, UserRole.ADMIN, UserRole.SUPER_ADMIN]).order_by('name')

    def read_assignee(self, pk):
        if not pk:
            return None
        person = self.assignees_queryset().filter(pk=pk).first()
        if not person:
            raise ValidationError({'detail': 'Choose a reporter from the list.'})
        return person

    @action(detail=False, methods=['get'])
    def assignees(self, request):
        self.need(perms.SUBMISSIONS_VERIFY, 'Only an editor can assign submissions.')
        return Response([{'id': u.pk, 'name': u.name or u.email} for u in self.assignees_queryset()])

    @action(detail=False, methods=['get'])
    def counts(self, request):
        workflow.sync_published()
        rows = self.visible()
        new = Q(status=SubmissionStatus.NEW)
        return Response(rows.aggregate(
            NEW=Count('id', filter=new & Q(isLikelySpam=False)), SPAM=Count('id', filter=new & Q(isLikelySpam=True)), ALL=Count('id'),
            **{s: Count('id', filter=Q(status=s)) for s in SubmissionStatus.values if s != SubmissionStatus.NEW},
        ))

    @action(detail=True, methods=['post'], url_path='status')
    def set_status(self, request, pk=None):
        try:
            workflow.change_status(
                self.get_object(), request.data.get('status'), request.user,
                str(request.data.get('reason') or ''), str(request.data.get('message') or ''),
            )
        except services.WorkflowError as error:
            return Response({'detail': error.message, 'missing': error.missing}, status=400)
        return self.answer(self.get_object())

    @action(detail=True, methods=['patch'])
    def checklist(self, request, pk=None):
        submission = self.get_object()
        try:
            workflow.set_check(submission, request.user, request.data.get('key'), request.data.get('value'))
        except services.WorkflowError as error:
            raise ValidationError({'detail': error.message}) from error
        return self.answer(submission)

    @action(detail=True, methods=['post'])
    def file(self, request, pk=None):
        """A 10 minute link to one file. Opening or downloading an original is logged."""
        submission = self.get_object()
        media = submission.media.filter(pk=request.data.get('mediaId'), deletedAt__isnull=True).first()
        if not media:
            raise ValidationError({'detail': 'This file is no longer here.'})
        if media.scan == ScanResult.INFECTED:
            raise ValidationError({'detail': 'The virus scan found a problem, so this file stays closed.'})
        original = request.data.get('original') is True
        download = request.data.get('download') is True
        # Originals hold the camera's date and place.
        if original or media.externalUrl:
            self.need(perms.SUBMISSIONS_VERIFY, 'Only an editor can open the original file.')
        name = ''
        if download:
            typed = str(request.data.get('name') or '')
            extension = suggested_name(submission, media, 1).rsplit('.', 1)[-1]
            if not original and media.cleanFile:
                extension = media.cleanFile.name.rsplit('.', 1)[-1]
            base = '_'.join(filter(None, (make_slug(part) for part in re.split(r'[_\s]+', re.sub(r'\.\w{2,4}$', '', typed)))))
            name = f'{base[:100] or submission.ref}.{extension}'
        kind = 'original' if original or media.externalUrl else 'cleaned copy'
        services.log(request.user, 'downloaded a file from' if download else 'opened a file from', submission, detail=f'{kind} of file {media.pk[-6:].upper()}')
        if media.externalUrl:
            url = media.externalUrl
            if download and 'res.cloudinary.com' in url:
                url = url.replace('/upload/', f'/upload/fl_attachment:{name.rsplit(".", 1)[0]}/', 1)
            return Response({'url': url})
        return Response({'url': file_url(request, files.link_token(media, original, name))})

    @action(detail=True, methods=['post'])
    def article(self, request, pk=None):
        self.need(perms.SUBMISSIONS_VERIFY, 'Only an editor can create an article from a submission.')
        ids = request.data.get('mediaIds')
        if not isinstance(ids, list):
            raise ValidationError({'detail': 'Choose which photos and videos to use.'})
        try:
            content = workflow.create_article(self.get_object(), request.user, ids, lambda media: file_url(request, files.draft_token(media)))
        except services.WorkflowError as error:
            return Response({'detail': error.message, 'missing': error.missing}, status=400)
        return Response({'id': content.pk}, status=201)

    @action(detail=False, methods=['post'])
    def bulk(self, request):
        ids, name = request.data.get('ids'), request.data.get('action')
        if not isinstance(ids, list) or not 1 <= len(ids) <= 100:
            raise ValidationError({'detail': 'Choose between 1 and 100 submissions.'})
        if name == 'assign':
            self.need(perms.SUBMISSIONS_VERIFY, 'Only an editor can assign submissions.')
            person = self.read_assignee(request.data.get('assignedToId'))
        elif name in ('spam', 'reject'):
            self.need(perms.SUBMISSIONS_ALL, 'Only an editor can reject submissions.')
            reason = RejectReason.SPAM if name == 'spam' else str(request.data.get('reason') or '')
            if reason not in RejectReason.values:
                raise ValidationError({'detail': 'Choose a reason for rejecting these.'})
        else:
            raise ValidationError({'detail': 'Unknown action.'})
        done, failed = [], []
        for submission in self.visible().filter(pk__in=ids):
            try:
                if name == 'assign':
                    submission.assignedTo = person
                    submission.save(update_fields=['assignedTo'])
                    services.log(request.user, 'updated', submission, detail=f'assigned to {person.name or person.email}' if person else 'assigned to nobody')
                else:
                    workflow.change_status(submission, SubmissionStatus.REJECTED, request.user, reason)
                done.append(submission.pk)
            except services.WorkflowError as error:
                failed.append({'id': submission.pk, 'title': f'#{submission.ref}', 'reason': error.message})
        return Response({'done': done, 'failed': failed})
