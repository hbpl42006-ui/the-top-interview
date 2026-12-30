"""
What readers can see. These views keep the URLs and field names the website has
always used, but read from the shared Content table and only ever return stories
that are published, due and not deleted. Nothing here can be written to.
"""
from django.core import signing
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import permissions, serializers, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from core.serializers import CategorySerializer, TagSerializer
from submissions.workflow import public_credit

from . import services
from .models import Content, StoryStatus, StoryType
from .text import html_to_text


def city_detail(city):
    return {'name': city.name, 'state': {'name': city.state.name}} if city else None


def extra_field(name, default=None):
    class Field(serializers.Field):
        def __init__(self, **kwargs):
            super().__init__(source='*', read_only=True, **kwargs)

        def to_representation(self, obj):
            value = obj.extra.get(name)
            return default if value in (None, '') else value
    return Field()


class StorySerializer(serializers.ModelSerializer):
    """Fields every story type shares. `body` is plain text for older clients; `bodyHtml` is the real body."""
    LIST_ONLY_OMITS = ('body', 'bodyHtml', 'metaTitle', 'metaDescription', 'ogImage')

    status = serializers.SerializerMethodField()
    body = serializers.SerializerMethodField()
    bodyHtml = serializers.CharField(source='body')
    reporterDetail = serializers.SerializerMethodField()
    cityDetail = serializers.SerializerMethodField()
    locationLabel = serializers.SerializerMethodField()
    imageCaption = extra_field('imageCaption')
    imageCredit = extra_field('imageCredit')
    filePhoto = extra_field('filePhoto', False)

    class Meta:
        model = Content
        fields = (
            'id', 'slug', 'titleHi', 'excerpt', 'body', 'bodyHtml', 'imageAlt', 'status', 'views', 'publishedAt',
            'updatedAt', 'createdAt', 'reporterDetail', 'cityDetail', 'locationLabel', 'metaTitle', 'metaDescription', 'ogImage',
            'imageCaption', 'imageCredit', 'filePhoto',
        )

    def get_fields(self):
        fields = super().get_fields()
        view = self.context.get('view')
        if getattr(view, 'action', None) == 'list':
            for name in self.LIST_ONLY_OMITS:
                fields.pop(name, None)
        return fields

    def get_status(self, obj):
        return StoryStatus.PUBLISHED

    def get_body(self, obj):
        return html_to_text(obj.body)

    def get_reporterDetail(self, obj):
        return {'slug': obj.reporter.slug, 'name': obj.reporter.name} if obj.reporter else None

    def get_cityDetail(self, obj):
        return city_detail(obj.primary_city)

    def get_locationLabel(self, obj):
        # A hand-written place name (for example a village) wins over the chosen city.
        label = obj.extra.get('locationLabel')
        return label or (obj.primary_city.name if obj.primary_city else None)


class NewsSerializer(StorySerializer):
    LIST_ONLY_OMITS = StorySerializer.LIST_ONLY_OMITS + ('quoteText', 'quoteAttribution', 'keyPoints')

    headline = serializers.CharField(source='title')
    image = serializers.CharField()
    subheadline = extra_field('subheadline')
    videoUrl = extra_field('videoUrl')
    contentLabel = extra_field('contentLabel', 'NEWS')
    factCheck = extra_field('factCheck')
    quoteText = extra_field('quoteText')
    quoteAttribution = extra_field('quoteAttribution')
    keyPoints = extra_field('keyPoints')
    readerCredit = serializers.SerializerMethodField()
    breakingUntil = serializers.DateTimeField(source='breaking_until')
    heroFrom = serializers.SerializerMethodField()
    heroUntil = serializers.SerializerMethodField()
    category = CategorySerializer(read_only=True)
    tags = TagSerializer(many=True, read_only=True)
    city = serializers.SerializerMethodField()
    reporter = serializers.SerializerMethodField()

    class Meta(StorySerializer.Meta):
        fields = StorySerializer.Meta.fields + (
            'headline', 'image', 'subheadline', 'videoUrl', 'contentLabel', 'factCheck', 'quoteText', 'quoteAttribution',
            'keyPoints', 'readerCredit', 'isBreaking', 'breakingUntil', 'isFeatured', 'heroFrom', 'heroUntil', 'readMinutes', 'category', 'tags', 'city', 'reporter',
        )

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        if request and request.query_params.get('includeTags') == 'false':
            fields.pop('tags', None)
        return fields

    def get_city(self, obj):
        return city_detail(obj.primary_city)

    def get_heroFrom(self, obj):
        return obj.hero_window[0] if obj.hero_window else None

    def get_heroUntil(self, obj):
        return obj.hero_window[1] if obj.hero_window else None

    get_reporter = StorySerializer.get_reporterDetail

    def get_readerCredit(self, obj):
        """Who sent the first tip: their name if they agreed to it, otherwise a general label."""
        submission = getattr(obj, 'submission', None)
        return public_credit(submission) if submission else None


class GroundReportSerializer(StorySerializer):
    headline = serializers.CharField(source='title')
    image = serializers.CharField()
    videoUrl = extra_field('videoUrl')
    duration = extra_field('duration')
    mapQuery = extra_field('mapQuery', '')
    tags = TagSerializer(many=True, read_only=True)
    city = serializers.SerializerMethodField()
    reporter = serializers.CharField(source='reporter_id')

    class Meta(StorySerializer.Meta):
        fields = StorySerializer.Meta.fields + ('headline', 'image', 'videoUrl', 'duration', 'mapQuery', 'tags', 'city', 'reporter')

    def get_city(self, obj):
        return obj.primary_city.id if obj.primary_city else None


class InterviewSerializer(StorySerializer):
    topic = serializers.CharField(source='title')
    thumbnail = serializers.CharField(source='image')
    videoUrl = extra_field('videoUrl')
    duration = extra_field('duration', '')
    category = extra_field('interviewCategory', '')
    guest = extra_field('guestId')
    guestDetail = serializers.SerializerMethodField()
    tags = TagSerializer(many=True, read_only=True)
    reporter = serializers.CharField(source='reporter_id')

    class Meta(StorySerializer.Meta):
        fields = StorySerializer.Meta.fields + (
            'topic', 'thumbnail', 'videoUrl', 'duration', 'category', 'guest', 'guestDetail', 'tags', 'reporter',
        )

    def get_guestDetail(self, obj):
        return {
            'name': obj.extra.get('guestName') or '',
            'designation': obj.extra.get('guestDesignation') or '',
            'photo': obj.extra.get('guestPhoto') or '',
        }


class SpecialReportSerializer(StorySerializer):
    LIST_ONLY_OMITS = ('body', 'bodyHtml')

    title = serializers.CharField()
    dek = serializers.CharField(source='excerpt')
    image = serializers.CharField()
    location = serializers.SerializerMethodField()
    chapters = extra_field('chapters', [])
    timeline = extra_field('timeline', [])
    seriesName = extra_field('seriesName')
    reporter = serializers.CharField(source='reporter_id')

    class Meta(StorySerializer.Meta):
        fields = StorySerializer.Meta.fields + ('title', 'dek', 'image', 'location', 'chapters', 'timeline', 'seriesName', 'reporter')

    def get_location(self, obj):
        return self.get_locationLabel(obj) or ''


SERIALIZERS = {
    StoryType.NEWS: NewsSerializer,
    StoryType.GROUND_REPORT: GroundReportSerializer,
    StoryType.INTERVIEW: InterviewSerializer,
    StoryType.SPECIAL_REPORT: SpecialReportSerializer,
}


def live_stories(story_type=None):
    queryset = Content.objects.live().select_related('category', 'reporter', 'submission').prefetch_related('locationLinks__city__state', 'tags')
    return queryset.filter(type=story_type) if story_type else queryset


class LiveStoryViewSet(viewsets.ReadOnlyModelViewSet):
    """Base for the four public story endpoints."""
    story_type = None
    permission_classes = [permissions.AllowAny]
    authentication_classes = []  # an expired login must never break the public site
    filter_backends = []
    lookup_field = 'slug'
    # query parameter -> model lookup
    text_filters = {
        'slug': 'slug', 'category__name': 'category__name', 'reporter__slug': 'reporter__slug',
        'city__state__name': 'locationLinks__city__state__name', 'city__name': 'locationLinks__city__name',
    }
    bool_filters = ('isBreaking', 'isFeatured')
    orderings = {'views', '-views', 'publishedAt', '-publishedAt'}

    def get_serializer_class(self):
        return SERIALIZERS[self.story_type]

    def get_queryset(self):
        queryset = live_stories(self.story_type)
        params = self.request.query_params
        for name, lookup in self.text_filters.items():
            if params.get(name):
                queryset = queryset.filter(**{lookup: params[name]})
        for name in self.bool_filters:
            if params.get(name) in ('true', 'false'):
                queryset = queryset.filter(**{name: params[name] == 'true'})
        if params.get('fromReaders') == 'true':
            queryset = queryset.filter(submission__isnull=False)
        if params.get('search'):
            term = params['search']
            queryset = queryset.filter(Q(title__icontains=term) | Q(titleHi__icontains=term) | Q(excerpt__icontains=term))
        ordering = params.get('ordering')
        ordering = ordering if ordering in self.orderings else '-publishedAt'
        queryset = queryset.order_by(ordering, 'id').distinct()
        # Special reports keep chapters in `extra`; the other lists never need the body.
        return queryset.defer('body') if self.action == 'list' else queryset

    def list(self, request, *args, **kwargs):
        raw_limit = request.query_params.get('limit')
        if raw_limit is None:
            return super().list(request, *args, **kwargs)
        try:
            limit = min(max(int(raw_limit), 1), 50)
        except ValueError:
            limit = 20
        return Response(self.get_serializer(self.get_queryset()[:limit], many=True).data)


class NewsViewSet(LiveStoryViewSet):
    story_type = StoryType.NEWS


class GroundReportViewSet(LiveStoryViewSet):
    story_type = StoryType.GROUND_REPORT


class InterviewViewSet(LiveStoryViewSet):
    story_type = StoryType.INTERVIEW


class SpecialReportViewSet(LiveStoryViewSet):
    story_type = StoryType.SPECIAL_REPORT


class PreviewView(APIView):
    """One story by signed link, whatever its status. The link stops working after two hours."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        try:
            content = services.content_from_preview_token(request.query_params.get('token', ''))
        except signing.BadSignature:
            content = None
        if not content:
            return Response({'detail': 'This preview link has expired. Open the preview again from the editor.'}, status=404)
        data = SERIALIZERS[content.type](content, context={'request': request}).data
        data['publishedAt'] = data['publishedAt'] or timezone.now()
        response = Response({'type': content.type, 'story': data})
        response['Cache-Control'] = 'no-store'
        return response


def live_filter(prefix):
    """The `live()` rule as a filter for counting stories through a relation."""
    return Q(**{
        f'{prefix}__status': StoryStatus.PUBLISHED, f'{prefix}__publishedAt__lte': timezone.now(), f'{prefix}__deletedAt__isnull': True,
    })


def live_count(relation, story_type=None):
    condition = live_filter(relation)
    if story_type:
        condition &= Q(**{f'{relation}__type': story_type})
    return Count(relation, filter=condition, distinct=True)


HREFS = {
    StoryType.NEWS: ('news', 'News'), StoryType.GROUND_REPORT: ('ground-report', 'Ground Report'),
    StoryType.INTERVIEW: ('interview', 'Interview'), StoryType.SPECIAL_REPORT: ('special-report', 'Special Report'),
}


def search_stories(query):
    match = (
        Q(title__icontains=query) | Q(titleHi__icontains=query) | Q(extra__locationLabel__icontains=query)
        | Q(extra__guestName__icontains=query) | Q(locationLinks__city__name__icontains=query)
    )
    results = []
    for story_type, limit in ((StoryType.NEWS, 6), (StoryType.GROUND_REPORT, 4), (StoryType.INTERVIEW, 4), (StoryType.SPECIAL_REPORT, 3)):
        path, label = HREFS[story_type]
        for row in live_stories(story_type).filter(match).distinct().order_by('-publishedAt')[:limit]:
            title, meta = row.title, row.category.name if row.category else ''
            if story_type == StoryType.INTERVIEW:
                title, meta = f"{row.extra.get('guestName', '')}: {row.title}", row.extra.get('guestDesignation', '')
            elif story_type != StoryType.NEWS:
                meta = row.extra.get('locationLabel') or (row.primary_city.name if row.primary_city else '')
            results.append({'title': title, 'href': f'/{path}/{row.slug}', 'type': label, 'meta': meta})
    return results
