"""What only the staff panel needs: its dashboard, the profile page, the front page list and the photo library."""
from datetime import timedelta

from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.core.exceptions import ValidationError as PasswordError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db.models import Count, Q
from django.http import FileResponse, HttpResponse
from django.urls import reverse
from django.utils import timezone
from rest_framework import mixins, permissions, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts import security
from accounts.models import User
from core.cloudinary_uploads import upload_file
from news.models import Reporter
from submissions import media as files
from submissions.models import NewsSubmission, ScanResult
from submissions.workflow import sync_published

from . import permissions as perms
from . import serializers as s
from . import services
from .models import Content, MediaAsset, StoryStatus, StoryType
from .views import AdminPagination

UPLOAD_SALT = 'media-library-upload'
FILE_SALT = 'media-library-file'
LINK_SECONDS = 10 * 60


class ReporterNamesViewSet(viewsets.ReadOnlyModelViewSet):
    """Names for the "Reporter" field of a story. The pages of reporters are edited in the admin panel."""
    class Serializer(serializers.ModelSerializer):
        class Meta:
            model = Reporter
            fields = ('id', 'slug', 'name', 'designation')

    permission_classes = [perms.requires(perms.CONTENT_VIEW)]
    pagination_class = AdminPagination
    filter_backends = []
    serializer_class = Serializer
    queryset = Reporter.objects.order_by('name')


class StaffDashboardView(APIView):
    permission_classes = [perms.IsStaffMember]

    def get(self, request):
        user = request.user
        now = timezone.now()
        data = {}
        sees_all = perms.has_cap(user, perms.CONTENT_VIEW)
        if sees_all or perms.has_cap(user, perms.CONTENT_WRITE):
            everything = Content.objects.filter(deletedAt__isnull=True)
            own = everything.owned_by(user)
            is_own = Q(createdBy=user) | Q(reporter__user=user)
            in_scope = Q() if sees_all else is_own
            stories = everything if sees_all else own
            today = timezone.localtime(now, services.NEWSROOM_ZONE).replace(hour=0, minute=0, second=0, microsecond=0)
            monday = today - timedelta(days=today.weekday())
            waiting = Q(status=StoryStatus.IN_REVIEW) | (Q(status=StoryStatus.DRAFT) & ~Q(reviewNote=''))
            unfinished = Q(status__in=[StoryStatus.DRAFT, StoryStatus.IN_REVIEW])
            published = in_scope & Q(status=StoryStatus.PUBLISHED)
            # Every query is a round trip to the database, so all the numbers come from one.
            counts = everything.aggregate(
                drafts=Count('pk', filter=is_own & Q(status=StoryStatus.DRAFT)),
                inReview=Count('pk', filter=in_scope & Q(status=StoryStatus.IN_REVIEW)),
                scheduledToday=Count('pk', filter=published & Q(publishedAt__gt=now, publishedAt__lt=today + timedelta(days=1))),
                publishedThisWeek=Count('pk', filter=published & Q(publishedAt__lte=now, publishedAt__gte=monday)),
                queue=Count('pk', filter=waiting if sees_all else is_own & unfinished),
            )
            queue_count = counts.pop('queue')
            data['tiles'] = {**counts, 'weekStart': monday.date()}
            # Editors see what is waiting for them, oldest first. Reporters see their own unfinished work.
            queue = stories.filter(waiting).order_by('updatedAt') if sees_all else own.filter(unfinished).order_by('-updatedAt')
            rows = queue.select_related('category', 'reporter', 'createdBy').prefetch_related('locationLinks__city').defer('body')[:6]
            data['queue'] = {'count': queue_count, 'items': [
                {
                    'id': row.pk, 'type': row.type, 'title': row.title or row.titleHi, 'displayStatus': row.display_status, 'updatedAt': row.updatedAt,
                    'reporter': row.reporter.name if row.reporter else row.createdBy.name if row.createdBy else '',
                } for row in rows
            ]}
        if perms.has_cap(user, perms.SUBMISSIONS):
            sync_published()
            waiting = Q(status__in=['NEW', 'UNDER_REVIEW', 'NEEDS_INFO'], assignedTo=user)
            if perms.has_cap(user, perms.SUBMISSIONS_ALL):
                waiting = Q(status='NEW', isLikelySpam=False) | Q(replyWaiting=True)
            data['submissions'] = NewsSubmission.objects.filter(waiting).count()
        return Response(data)


class ProfileView(APIView):
    permission_classes = [perms.IsStaffMember]

    def get(self, request):
        user = request.user
        reporter = Reporter.objects.filter(user=user).first()
        return Response({
            'name': user.name, 'email': user.email, 'role': user.role,
            'reporter': {'name': reporter.name, 'slug': reporter.slug, 'designation': reporter.designation, 'photo': reporter.photo} if reporter else None,
        })

    def patch(self, request):
        name = ' '.join(str(request.data.get('name') or '').split())
        if not 2 <= len(name) <= 100:
            raise ValidationError({'name': ['Write your name with 2 to 100 letters.']})
        request.user.name = name
        request.user.save(update_fields=['name', 'updatedAt'])
        services.log(request.user, 'changed their own name', request.user, title='')
        return self.get(request)


class PasswordView(APIView):
    """Also works before the first password change, when everything else is closed."""
    permission_classes = [perms.IsStaffAccount]

    def post(self, request):
        user = request.user
        current, new = str(request.data.get('current') or ''), str(request.data.get('new') or '')
        if security.is_locked(user):
            raise PermissionDenied('Too many wrong passwords. Try again in 15 minutes.')
        if not security.password_matches(user, current):
            security.record_failure(user)
            raise ValidationError({'current': ['This is not your current password.']})
        if new == current:
            raise ValidationError({'new': ['Choose a password you have not used here before.']})
        try:
            validate_password(new, user)
        except PasswordError as error:
            raise ValidationError({'new': error.messages}) from error
        user.set_password(new)
        user.mustChangePassword, user.failedLogins = False, 0
        user.save(update_fields=['password', 'mustChangePassword', 'failedLogins', 'updatedAt'])
        services.log(user, 'changed their own password', user, title='')
        return Response(status=204)


class HighlightsView(APIView):
    """The large story on the home page and the "Breaking" line."""
    permission_classes = [perms.requires(perms.CONTENT_PUBLISH)]
    WORDS = {
        ('isFeatured', True): 'made a lead story', ('isFeatured', False): 'removed from lead stories',
        ('isBreaking', True): 'marked as breaking', ('isBreaking', False): 'removed from breaking',
    }

    def get(self, request):
        news = Content.objects.filter(type=StoryType.NEWS).select_related('category', 'reporter').prefetch_related('locationLinks__city').defer('body')
        shown = news.live() | news.scheduled()
        context = {'request': request}
        rows = {
            'isFeatured': [story for story in shown.filter(isFeatured=True).order_by('-publishedAt') if story.still_hero],
            'isBreaking': [story for story in shown.filter(isBreaking=True).order_by('-publishedAt') if story.still_breaking],
        }
        return Response({field: s.ContentListSerializer(stories, many=True, context=context).data for field, stories in rows.items()})

    def post(self, request):
        field, value = request.data.get('field'), request.data.get('on')
        if (field, value) not in self.WORDS or not isinstance(value, bool):
            raise ValidationError({'detail': 'Unknown action.'})
        story = Content.objects.filter(pk=request.data.get('id'), type=StoryType.NEWS, status=StoryStatus.PUBLISHED, deletedAt__isnull=True).first()
        if not story:
            raise ValidationError({'detail': 'Choose a published news story.'})
        (services.set_hero if field == 'isFeatured' else services.set_breaking)(story, value)
        story.save(update_fields=[field, 'extra'])
        services.log(request.user, self.WORDS[field, value], story)
        return self.get(request)


class MediaLibraryViewSet(mixins.ListModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Everyone who writes may look, download and upload. Editors may also describe and hide photos."""
    permission_classes = [perms.requires(perms.LIBRARY)]
    pagination_class = AdminPagination
    filter_backends = []
    serializer_class = s.MediaAssetSerializer
    http_method_names = ['get', 'post', 'patch', 'head', 'options']

    def get_queryset(self):
        rows = MediaAsset.objects.select_related('uploadedBy')
        if self.action == 'list':
            params = self.request.query_params
            rows = rows.filter(hiddenAt__isnull=params.get('show') != 'hidden')
            if params.get('mine') == 'true':
                rows = rows.filter(uploadedBy=self.request.user)
            if params.get('needsAlt') == 'true':
                rows = rows.filter(alt='')
            for word in params.get('q', '').split()[:6]:
                rows = rows.filter(Q(name__icontains=word) | Q(alt__icontains=word))
        return rows

    def need_editor(self):
        if not perms.has_cap(self.request.user, perms.CONTENT_PUBLISH):
            raise PermissionDenied('Only an editor can change photos in the library.')

    def perform_update(self, serializer):
        self.need_editor()
        services.log(self.request.user, 'edited', serializer.save())

    @action(detail=True, methods=['post'])
    def hide(self, request, pk=None):
        self.need_editor()
        asset = self.get_object()
        hidden = request.data.get('hidden') is not False
        asset.hiddenAt = timezone.now() if hidden else None
        asset.save(update_fields=['hiddenAt'])
        services.log(request.user, 'hid' if hidden else 'brought back', asset)
        return Response(self.get_serializer(asset).data)

    @action(detail=False, methods=['post'])
    def ticket(self, request):
        """Lets the browser send one or more photos straight to this server. Photos are too large for the website's own server."""
        return Response({'ticket': signing.dumps(request.user.pk, salt=UPLOAD_SALT)})

    @action(detail=True, methods=['post'])
    def download(self, request, pk=None):
        asset = self.get_object()
        services.log(request.user, 'downloaded', asset)
        return Response({'url': request.build_absolute_uri(reverse('library-file', args=[signing.dumps(asset.pk, salt=FILE_SALT)]))})


class MediaUploadView(APIView):
    """Takes a photo from a browser that holds a ticket. Keeps the original private and publishes a copy without camera details."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    parser_classes = [MultiPartParser]

    def uploader(self, request):
        try:
            pk = signing.loads(str(request.data.get('ticket') or ''), salt=UPLOAD_SALT, max_age=LINK_SECONDS)
        except signing.BadSignature:
            raise PermissionDenied('Your login has expired. Sign in again to upload.') from None
        user = User.objects.filter(pk=pk).first()
        if not perms.has_cap(user, perms.LIBRARY) or user.mustChangePassword:
            raise PermissionDenied('You do not have permission to upload photos.')
        return user

    def post(self, request):
        user = self.uploader(request)
        upload = request.FILES.get('file')
        if not upload or not upload.size:
            raise ValidationError({'detail': 'Choose a photo first.'})
        if upload.size > files.IMAGE_MAX_BYTES:
            raise ValidationError({'detail': 'Photos must be 10 MB or smaller.'})
        data = upload.read()
        if not files.real_type(data[:16]).startswith('image/'):
            raise ValidationError({'detail': 'Choose a JPG, PNG, WebP or AVIF photo.'})
        try:
            checked, (extension, original), clean = files.prepare(upload.name, data)
        except files.MediaError as error:
            raise ValidationError({'detail': str(error)}) from error
        if checked.scan == ScanResult.INFECTED:
            raise ValidationError({'detail': 'The virus scan found a problem with this file, so it was not saved.'})
        try:
            url = upload_file(SimpleUploadedFile(f'photo.{clean[0]}', clean[1]), 'library', 'image')
        except Exception as error:
            raise ValidationError({'detail': 'The photo could not be saved. Please try again in a moment.'}) from error
        asset = MediaAsset(
            url=url, name=(checked.originalName or 'photo')[:255], alt=' '.join(str(request.data.get('alt') or '').split())[:300],
            mimeType=checked.mimeType, size=checked.size, width=checked.metadata.get('width', 0), height=checked.metadata.get('height', 0), uploadedBy=user,
        )
        asset.original.save(f'{asset.pk}.{extension}', ContentFile(original), save=False)
        asset.save()
        services.log(user, 'uploaded', asset)
        return Response(s.MediaAssetSerializer(asset).data, status=201)


class LibraryFileView(APIView):
    """The original photo, for whoever holds a signed link. Links are made for staff and stop working after 10 minutes."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        try:
            asset = MediaAsset.objects.get(pk=signing.loads(token, salt=FILE_SALT, max_age=LINK_SECONDS))
            response = FileResponse(asset.original.open('rb'), as_attachment=True, filename=asset.name, content_type=asset.mimeType)
        except (signing.BadSignature, MediaAsset.DoesNotExist, FileNotFoundError):
            return HttpResponse('This link has expired. Go back and download the photo again.', status=404, content_type='text/plain')
        response['Cache-Control'] = 'private, no-store'
        response['X-Robots-Tag'] = 'noindex'
        return response
