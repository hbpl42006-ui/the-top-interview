import os
from datetime import timedelta

import cloudinary
from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Count, Max, ProtectedError, Q, prefetch_related_objects
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts import security
from accounts.models import Notification, User
from core.models import AnalyticsEvent, Category, State
from marketing.models import Advertisement
from media_content.models import Podcast, PodcastEpisode, Video
from news.models import Comment, Reporter, TeamMember
from submissions.models import ContactSubmission, NewsletterSubscriber, NewsSubmission
from submissions.workflow import publish_files, sync_published

from . import permissions as perms
from . import serializers as s
from . import services
from .models import AuditLog, Content, StoryStatus, StoryType
from .text import make_slug


class AdminPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = 'pageSize'
    max_page_size = 200


def workflow_response(error, code=status.HTTP_400_BAD_REQUEST):
    return Response({'detail': error.message, 'missing': error.missing}, status=code)


class MeView(APIView):
    permission_classes = [perms.IsStaffAccount]

    def get(self, request):
        reporter = Reporter.objects.filter(user=request.user).first()
        return Response({
            'id': request.user.id, 'name': request.user.name, 'email': request.user.email, 'role': request.user.role,
            'mustChangePassword': request.user.mustChangePassword,
            'can': sorted(perms.ROLE_CAPS.get(request.user.role, set())),
            'reporter': {'id': reporter.id, 'name': reporter.name} if reporter else None,
        })


class ContentViewSet(viewsets.ModelViewSet):
    permission_classes = [perms.ContentPermission]
    pagination_class = AdminPagination
    serializer_class = s.ContentSerializer
    filter_backends = []
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_serializer_class(self):
        return s.ContentListSerializer if self.action == 'list' else s.ContentSerializer

    def get_queryset(self):
        queryset = Content.objects.select_related('category', 'reporter').prefetch_related('locationLinks__city', 'tags')
        user = self.request.user
        if not perms.has_cap(user, perms.CONTENT_VIEW):
            queryset = queryset.owned_by(user)
        if self.action == 'list':
            return self.filter_list(queryset.defer('body'))
        return queryset

    def filter_list(self, queryset):
        params = self.request.query_params
        now = timezone.now()
        wanted = params.get('status', '')
        queryset = queryset.filter(deletedAt__isnull=wanted != 'TRASH')
        if wanted == 'NEEDS_INFO':
            queryset = queryset.filter(status=StoryStatus.DRAFT).exclude(reviewNote='')
        elif wanted == 'SCHEDULED':
            queryset = queryset.filter(status=StoryStatus.PUBLISHED, publishedAt__gt=now)
        elif wanted == 'PUBLISHED':
            queryset = queryset.filter(status=StoryStatus.PUBLISHED).exclude(publishedAt__gt=now)
        elif wanted in StoryStatus.values:
            queryset = queryset.filter(status=wanted)
        if params.get('type') in StoryType.values:
            queryset = queryset.filter(type=params['type'])
        if params.get('category'):
            queryset = queryset.filter(category_id=params['category'])
        if params.get('reporter'):
            queryset = queryset.filter(reporter_id=params['reporter'])
        if params.get('mine') == 'true':
            queryset = queryset.owned_by(self.request.user)
        if params.get('hasVideo') == 'true':
            queryset = queryset.filter(extra__videoUrl__startswith='http')
        if params.get('needsImage') == 'true':
            queryset = queryset.filter(Q(image='') | Q(image__contains='picsum.photos')).exclude(status=StoryStatus.ARCHIVED)
        # "date" is the publish date for published stories and the last edit for the rest.
        for key, lookup in (('from', 'gte'), ('to', 'lt')):
            value = parse_datetime(params.get(key, '')) if params.get(key) else None
            if value:
                queryset = queryset.filter(
                    Q(status=StoryStatus.PUBLISHED, **{f'publishedAt__{lookup}': value})
                    | (~Q(status=StoryStatus.PUBLISHED) & Q(**{f'updatedAt__{lookup}': value}))
                )
        search = params.get('q', '').strip()
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) | Q(titleHi__icontains=search) | Q(slug__icontains=search)
                | Q(extra__guestName__icontains=search)
            )
        return queryset.order_by('-updatedAt', 'id')

    def check_reporter_fields(self, serializer, content=None):
        """Reporters always write under their own name and cannot push stories onto the front page."""
        user = self.request.user
        if perms.has_cap(user, perms.CONTENT_PUBLISH):
            return {}
        data = serializer.validated_data
        data.pop('isBreaking', None)
        data.pop('isFeatured', None)
        data.pop('reporter', None)
        extra = data.get('extra')
        for key in ('factCheck', 'heroFrom', 'heroUntil') if extra else ():
            extra.pop(key, None)
            if content and key in content.extra:
                extra[key] = content.extra[key]
        profile = Reporter.objects.filter(user=user).first()
        return {} if content else {'reporter': profile}

    @transaction.atomic
    def perform_create(self, serializer):
        if serializer.validated_data['type'] == StoryType.SPECIAL_REPORT and not perms.has_cap(self.request.user, perms.CONTENT_PUBLISH):
            raise PermissionDenied('Only an editor can start a special report.')
        forced = self.check_reporter_fields(serializer)
        content = serializer.save(createdBy=self.request.user, **forced)
        services.log(self.request.user, 'created', content)

    def partial_update(self, request, *args, **kwargs):
        with transaction.atomic():
            content = self.get_object()
            # Lock the row so two people saving at once cannot overwrite each other unnoticed.
            locked = Content.objects.select_for_update().get(pk=content.pk)
            if locked.deletedAt:
                raise ValidationError({'detail': 'This story is in the trash. Restore it first.'})
            base = parse_datetime(str(request.data.get('baseUpdatedAt') or ''))
            if base and abs((locked.updatedAt - base).total_seconds()) > 0.001:
                last = AuditLog.objects.filter(objectType='Content', objectId=content.pk).first()
                who = last.userName if last else 'Someone'
                return Response(
                    {'detail': f'{who} changed this story after you opened it. Reload to see the latest version.', 'conflict': True},
                    status=status.HTTP_409_CONFLICT,
                )
            serializer = self.get_serializer(content, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            self.check_reporter_fields(serializer, content)
            content = serializer.save()
            if content.status == StoryStatus.PUBLISHED:
                try:
                    services.ensure_publishable(content)
                    if publish_files(content):
                        content.save(update_fields=['image', 'ogImage', 'body', 'extra'])
                except services.WorkflowError as error:
                    transaction.set_rollback(True)
                    return workflow_response(error)
            services.log(request.user, 'edited', content)
        return Response(self.get_serializer(self.get_queryset().get(pk=content.pk)).data)

    def perform_destroy(self, instance):
        """Moves the story to the trash. Nothing is erased."""
        instance.deletedAt = timezone.now()
        instance.save(update_fields=['deletedAt'])
        services.log(self.request.user, 'deleted', instance)

    @action(detail=True, methods=['post'])
    def restore(self, request, pk=None):
        content = self.get_object()
        content.deletedAt = None
        if content.status == StoryStatus.PUBLISHED:
            content.status = StoryStatus.DRAFT  # never put a story back online by surprise
        content.save(update_fields=['deletedAt', 'status'])
        services.log(request.user, 'restored', content)
        return Response(self.get_serializer(content).data)

    @action(detail=True, methods=['post'], url_path='status')
    def set_status(self, request, pk=None):
        content = self.get_object()
        name = request.data.get('action')
        if name not in services.TRANSITIONS:
            raise ValidationError({'detail': 'Unknown action.'})
        if name not in services.REPORTER_ACTIONS and not perms.has_cap(request.user, perms.CONTENT_PUBLISH):
            raise PermissionDenied('Only an editor can do this. Send the story for review instead.')
        publish_at = self.read_publish_at(request)
        note = str(request.data.get('note') or '').strip()[:2000] if perms.has_cap(request.user, perms.CONTENT_PUBLISH) else ''
        try:
            services.change_status(content, name, request.user, publish_at, note)
        except services.WorkflowError as error:
            return workflow_response(error)
        return Response(self.get_serializer(self.get_queryset().get(pk=content.pk)).data)

    def read_publish_at(self, request):
        raw = request.data.get('publishedAt')
        if not raw:
            return None
        value = parse_datetime(str(raw))
        if not value or timezone.is_naive(value):
            raise ValidationError({'detail': 'Choose a valid date and time.'})
        return value

    @action(detail=False, methods=['post'])
    def bulk(self, request):
        if not perms.has_cap(request.user, perms.CONTENT_PUBLISH):
            raise PermissionDenied('Only an editor can change several stories at once.')
        ids = request.data.get('ids')
        name = request.data.get('action')
        if not isinstance(ids, list) or not 1 <= len(ids) <= 100:
            raise ValidationError({'detail': 'Choose between 1 and 100 stories.'})
        category = None
        if name == 'category':
            category = Category.objects.filter(pk=request.data.get('categoryId')).first()
            if not category:
                raise ValidationError({'detail': 'Choose a category.'})
        elif name not in ('publish', 'unpublish', 'archive'):
            raise ValidationError({'detail': 'Unknown action.'})
        done, failed = [], []
        for content in self.get_queryset().filter(pk__in=ids, deletedAt__isnull=True):
            try:
                if category:
                    content.category = category
                    content.updatedAt = timezone.now()
                    content.save(update_fields=['category', 'updatedAt'])
                    services.log(request.user, 'edited', content, detail=f'Category: {category.name}')
                else:
                    services.change_status(content, name, request.user)
                done.append(content.pk)
            except services.WorkflowError as error:
                failed.append({'id': content.pk, 'title': content.title or 'Untitled', 'reason': error.message})
        return Response({'done': done, 'failed': failed})

    @action(detail=False, methods=['get'])
    def slug(self, request):
        """Suggests a free web address for a title, or checks one the editor typed."""
        story_type = request.query_params.get('type')
        if story_type not in StoryType.values:
            raise ValidationError({'detail': 'Unknown story type.'})
        exclude = request.query_params.get('id') or None
        typed = request.query_params.get('slug')
        if typed is not None:
            slug = make_slug(typed)
            return Response({'slug': slug, 'available': bool(slug) and not services.slug_taken(story_type, slug, exclude)})
        return Response({'slug': services.unique_slug(story_type, request.query_params.get('title', ''), exclude or 'new-story'), 'available': True})

    @action(detail=True, methods=['get'], url_path='preview-token')
    def preview_token(self, request, pk=None):
        return Response({'token': services.preview_token(self.get_object()), 'expiresIn': services.PREVIEW_MAX_AGE})

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        rows = AuditLog.objects.filter(objectType='Content', objectId=self.get_object().pk)[:50]
        return Response(s.AuditLogSerializer(rows, many=True).data)


class AuditedViewSet(viewsets.ModelViewSet):
    """Simple admin tables. Every create, edit and delete is written to the audit log."""
    pagination_class = AdminPagination
    filter_backends = []
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']
    in_use_message = 'This is still in use, so it cannot be deleted.'

    def in_use(self, instance):
        return False

    @transaction.atomic
    def perform_create(self, serializer):
        services.log(self.request.user, 'created', serializer.save())

    @transaction.atomic
    def perform_update(self, serializer):
        instance = serializer.save()
        detail = ', '.join(sorted(k for k in serializer.validated_data if k != 'password'))
        services.log(self.request.user, 'edited', instance, detail=detail)

    @transaction.atomic
    def perform_destroy(self, instance):
        if self.in_use(instance):
            raise ValidationError({'detail': self.in_use_message})
        services.log(self.request.user, 'deleted', instance)
        try:
            instance.delete()
        except ProtectedError as error:
            raise ValidationError({'detail': self.in_use_message}) from error


class CategoryAdminViewSet(AuditedViewSet):
    permission_classes = [perms.requires(perms.TAXONOMY, read=perms.CONTENT_WRITE)]
    serializer_class = s.CategoryAdminSerializer
    queryset = Category.objects.annotate(
        storyCount=Count('contents', filter=Q(contents__deletedAt__isnull=True)),
    ).order_by('name')
    in_use_message = 'Stories still use this category. Move them to another category first.'

    def in_use(self, instance):
        # The old tables also point here; deleting would erase their rows too.
        return instance.contents.exists() or instance.articles.exists()


class StateAdminViewSet(AuditedViewSet):
    permission_classes = [perms.requires(perms.TAXONOMY, read=perms.CONTENT_WRITE)]
    serializer_class = s.StateAdminSerializer
    queryset = State.objects.annotate(
        storyCount=Count('cities__contentLinks__content', filter=Q(cities__contentLinks__content__deletedAt__isnull=True), distinct=True),
    ).prefetch_related('cities').order_by('name')
    in_use_message = 'Stories or reporters still use cities in this state.'

    def in_use(self, instance):
        return instance.cities.filter(Q(contentLinks__isnull=False) | Q(reporters__isnull=False)).exists()


class ReporterAdminViewSet(AuditedViewSet):
    permission_classes = [perms.requires(perms.TAXONOMY, read=perms.CONTENT_VIEW)]
    serializer_class = s.ReporterAdminSerializer
    queryset = Reporter.objects.annotate(
        storyCount=Count('contents', filter=Q(contents__deletedAt__isnull=True)),
    ).order_by('name')
    in_use_message = 'This reporter still has stories. Give those stories to another reporter first.'

    def in_use(self, instance):
        return any(getattr(instance, name).exists() for name in ('contents', 'articles', 'groundReports', 'interviews'))

    def check_login_link(self, serializer):
        # Linking a login decides whose stories it can edit, so only a user manager may do it.
        if 'user' in serializer.validated_data and not perms.has_cap(self.request.user, perms.USERS):
            current = serializer.instance.user if serializer.instance else None
            if serializer.validated_data['user'] != current:
                raise PermissionDenied('Only a Super Admin can link a login to a reporter.')

    def perform_create(self, serializer):
        self.check_login_link(serializer)
        super().perform_create(serializer)

    def perform_update(self, serializer):
        self.check_login_link(serializer)
        super().perform_update(serializer)


class TeamMemberAdminViewSet(AuditedViewSet):
    permission_classes = [perms.requires(perms.SETTINGS)]
    serializer_class = s.TeamMemberAdminSerializer
    queryset = TeamMember.objects.order_by('displayOrder', 'name')


class AdvertisementAdminViewSet(AuditedViewSet):
    permission_classes = [perms.requires(perms.SETTINGS)]
    serializer_class = s.AdvertisementAdminSerializer
    queryset = Advertisement.objects.order_by('-createdAt')


class UserAdminViewSet(AuditedViewSet):
    permission_classes = [perms.requires(perms.USERS)]
    serializer_class = s.UserAdminSerializer
    queryset = User.objects.select_related('reporterProfile').order_by('createdAt')

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise ValidationError({'detail': 'You cannot delete your own account.'})
        super().perform_destroy(instance)

    @action(detail=True, methods=['post'])
    def unlock(self, request, pk=None):
        person = self.get_object()
        security.unlock(person)
        services.log(request.user, 'unlocked', person)
        return Response(self.get_serializer(person).data)


class NoCreateViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet,
):
    """Items that readers send in: staff can only change their status or delete them."""
    pagination_class = AdminPagination
    filter_backends = []
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = super().get_queryset()
        wanted = self.request.query_params.get('status')
        return queryset.filter(status=wanted) if wanted else queryset

    def perform_update(self, serializer):
        instance = serializer.save()
        services.log(self.request.user, instance.status.lower(), instance)

    def perform_destroy(self, instance):
        services.log(self.request.user, 'deleted', instance)
        instance.delete()


class CommentAdminViewSet(NoCreateViewSet):
    permission_classes = [perms.requires(perms.MODERATION)]
    serializer_class = s.CommentAdminSerializer
    queryset = Comment.objects.select_related('content').order_by('-createdAt')


class ContactAdminViewSet(NoCreateViewSet):
    permission_classes = [perms.requires(perms.MODERATION)]
    serializer_class = s.ContactAdminSerializer
    queryset = ContactSubmission.objects.order_by('-submittedAt')


class SubscriberAdminViewSet(mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    permission_classes = [perms.requires(perms.SETTINGS)]
    pagination_class = AdminPagination
    filter_backends = []
    serializer_class = s.SubscriberAdminSerializer
    queryset = NewsletterSubscriber.objects.order_by('-subscribedAt')

    def perform_destroy(self, instance):
        services.log(self.request.user, 'deleted', instance, title='Newsletter subscriber')
        instance.delete()


def publish_date(serializer):
    """Give a podcast or video a publish date the first time it is published."""
    instance = serializer.instance
    data = serializer.validated_data
    if data.get('status') == 'PUBLISHED' and not data.get('publishedAt') and not (instance and instance.publishedAt):
        return {'publishedAt': timezone.now()}
    return {}


class EpisodeAdminViewSet(AuditedViewSet):
    permission_classes = [perms.requires(perms.PODCASTS, read=perms.MEDIA_VIEW)]
    serializer_class = s.EpisodeAdminSerializer
    queryset = PodcastEpisode.objects.order_by('-episodeNumber')

    @transaction.atomic
    def perform_create(self, serializer):
        podcast = Podcast.objects.order_by('createdAt').first() or Podcast.objects.create(slug='the-top-interview-podcasts')
        latest = PodcastEpisode.objects.filter(podcast=podcast).aggregate(n=Max('episodeNumber'))['n'] or 0
        data = serializer.validated_data
        base = make_slug(data.get('slug') or data['title']) or 'episode'
        slug, number = base, 2
        while PodcastEpisode.objects.filter(slug=slug).exists():
            slug, number = f'{base}-{number}', number + 1
        episode = serializer.save(
            podcast=podcast, slug=slug, episodeNumber=data.get('episodeNumber') or latest + 1,
            duration=data.get('duration', ''), **publish_date(serializer),
        )
        services.log(self.request.user, 'created', episode)

    @transaction.atomic
    def perform_update(self, serializer):
        services.log(self.request.user, 'edited', serializer.save(**publish_date(serializer)), detail=', '.join(sorted(serializer.validated_data)))


class VideoAdminViewSet(AuditedViewSet):
    """
    Changes to videos that YouTube sync brings in. A row here overrides the synced
    video with the same YouTube id: its title, category, or whether it is shown.
    """
    permission_classes = [perms.requires(perms.VIDEOS, read=perms.VIDEOS_VIEW)]
    serializer_class = s.VideoAdminSerializer
    queryset = Video.objects.order_by('-publishedAt')

    @transaction.atomic
    def perform_create(self, serializer):
        data = serializer.validated_data
        if Video.objects.filter(youtubeId=data['youtubeId']).exists():
            raise ValidationError({'detail': 'This video is already in the list. Reload the page.'})
        video = serializer.save(
            slug=data['youtubeId'], duration=data.get('duration', ''),
            thumbnail=data.get('thumbnail') or f"https://img.youtube.com/vi/{data['youtubeId']}/hqdefault.jpg",
        )
        services.log(self.request.user, 'edited', video, detail='First change to a synced video')


class AuditLogView(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [perms.requires(perms.SETTINGS)]
    pagination_class = AdminPagination
    filter_backends = []
    serializer_class = s.AuditLogSerializer
    queryset = AuditLog.objects.all()


class AlertsView(APIView):
    """Security notices for the Super Admin who is signed in."""
    permission_classes = [perms.requires(perms.USERS)]

    def get(self, request):
        locked = User.objects.filter(lockedUntil__gt=timezone.now()).order_by('lockedUntil')
        notices = Notification.objects.filter(user=request.user, read=False).order_by('-createdAt')[:10]
        return Response({
            'notices': [{'id': n.pk, 'title': n.title, 'body': n.body, 'createdAt': n.createdAt} for n in notices],
            'locked': [{'id': u.pk, 'name': u.name, 'email': u.email, 'lockedUntil': u.lockedUntil} for u in locked],
        })

    def post(self, request):
        Notification.objects.filter(user=request.user, read=False).update(read=True)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SystemView(APIView):
    """Which outside services are set up. Says yes or no and never shows a key."""
    permission_classes = [perms.requires(perms.SETTINGS)]

    def get(self, request):
        return Response({
            'email': bool(settings.EMAIL_HOST), 'emailFrom': settings.DEFAULT_FROM_EMAIL, 'cloudinary': bool(cloudinary.config().cloud_name),
            'virusScan': bool(os.getenv('CLAMAV_HOST')), 'proxySecret': bool(os.getenv('PROXY_SHARED_SECRET')),
            'djangoAdmin': bool(os.getenv('DJANGO_ADMIN_ALLOWED_IPS', '').strip()), 'debug': settings.DEBUG,
        })

    def post(self, request):
        """Sends a test email to the person who asks for it."""
        if not settings.EMAIL_HOST:
            raise ValidationError({'detail': 'Email is not set up on the server yet.'})
        try:
            send_mail('Test email from The Top Interview', 'Email works.', None, [request.user.email])
        except Exception as error:
            raise ValidationError({'detail': f'The mail server did not accept it ({type(error).__name__}). Check the EMAIL settings on the server.'}) from error
        services.log(request.user, 'sent a test email to', request.user)
        return Response({'detail': f'Sent to {request.user.email}.'})


class DashboardView(APIView):
    """Things that need attention, limited to what this person may see."""
    permission_classes = [perms.IsStaffMember]

    def get(self, request):
        user = request.user
        now = timezone.now()
        data = {}
        sees_all = perms.has_cap(user, perms.CONTENT_VIEW)
        if sees_all or perms.has_cap(user, perms.CONTENT_WRITE):
            stories = Content.objects.filter(deletedAt__isnull=True).select_related('category', 'reporter').defer('body')
            if not sees_all:
                stories = stories.owned_by(user)
            # The browser sends the start of its day, so "today" means the editor's today.
            start = parse_datetime(request.query_params.get('dayStart', '')) or now.replace(hour=0, minute=0, second=0, microsecond=0)
            groups = {
                'inReview': (Q(status=StoryStatus.IN_REVIEW), 'updatedAt'),
                'drafts': (Q(status=StoryStatus.DRAFT), '-updatedAt'),
                'scheduledToday': (Q(status=StoryStatus.PUBLISHED, publishedAt__gt=now, publishedAt__gte=start, publishedAt__lt=start + timedelta(days=1)), 'publishedAt'),
                'needsImage': ((Q(image='') | Q(image__contains='picsum.photos')) & ~Q(status=StoryStatus.ARCHIVED), '-updatedAt'),
            }
            # Every query is a round trip to the database, so count all groups at once and skip the empty ones.
            counts = stories.aggregate(**{key: Count('pk', filter=rule) for key, (rule, _) in groups.items()})
            items = {key: list(stories.filter(rule).order_by(order)[:5]) if counts[key] else [] for key, (rule, order) in groups.items()}
            prefetch_related_objects([story for rows in items.values() for story in rows], 'locationLinks__city')
            data['content'] = {
                key: {'count': counts[key], 'items': s.ContentListSerializer(rows, many=True, context={'request': request}).data}
                for key, rows in items.items()
            }
            activity = AuditLog.objects.exclude(action='signed in')
            if not perms.has_cap(user, perms.CONTENT_PUBLISH):
                activity = activity.filter(user=user) if not sees_all else activity.filter(objectType='Content')
            elif not perms.has_cap(user, perms.SETTINGS):
                activity = activity.exclude(objectType__in=['User', 'NewsletterSubscriber'])
            data['activity'] = s.AuditLogSerializer(activity[:8], many=True).data
        if perms.has_cap(user, perms.MODERATION):
            data['inbox'] = {
                'comments': Comment.objects.filter(status='PENDING').count(),
                'contact': ContactSubmission.objects.filter(status='PENDING').count(),
            }
        if perms.has_cap(user, perms.SUBMISSIONS):
            sync_published()
            waiting = NewsSubmission.objects.filter(Q(status='NEW', isLikelySpam=False) | Q(replyWaiting=True))
            if not perms.has_cap(user, perms.SUBMISSIONS_ALL):
                waiting = NewsSubmission.objects.filter(assignedTo=user, status__in=['NEW', 'UNDER_REVIEW', 'NEEDS_INFO'])
            data['submissions'] = waiting.count()
        if sees_all:
            data['analytics'] = analytics_summary(now)
        return Response(data)


def analytics_summary(now):
    events = AnalyticsEvent.objects.filter(eventType='pageview')
    if not events.exists():
        return {'connected': False}
    week = events.filter(occurredAt__gte=now - timedelta(days=7))
    return {
        'connected': True,
        'views': week.count(),
        # The visitor id changes every day, so this counts each person once per day.
        'dailyVisitors': week.exclude(visitorHash='').values('visitorHash').distinct().count(),
        'topPages': list(week.values('path').annotate(views=Count('id')).order_by('-views', 'path')[:5]),
        'topReferrers': list(week.exclude(referrer='').values('referrer').annotate(views=Count('id')).order_by('-views', 'referrer')[:5]),
    }
