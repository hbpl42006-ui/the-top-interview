import hashlib
import hmac

from django.conf import settings
from django.utils import timezone
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from cms.models import StoryType
from cms.public import live_count
from cms.throttles import PublicFormThrottle, client_ip, from_our_website

from .models import AnalyticsEvent, Category, City, SiteSetting, SocialLink, State, Tag
from .serializers import (
    CategorySerializer, CitySerializer, SiteSettingSerializer, SocialLinkSerializer, StateSerializer, TagSerializer,
)


class PublicViewSet(viewsets.ReadOnlyModelViewSet):
    """Readers can only look these up. Editors change them through /api/cms/."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []


class CategoryViewSet(PublicViewSet):
    serializer_class = CategorySerializer
    filterset_fields = ['name', 'slug']

    def get_queryset(self):
        return Category.objects.annotate(storyCount=live_count('contents')).order_by('name')


class TagViewSet(PublicViewSet):
    queryset = Tag.objects.order_by('name')
    serializer_class = TagSerializer


class StateViewSet(PublicViewSet):
    serializer_class = StateSerializer
    filterset_fields = ['slug']

    def get_queryset(self):
        relation = 'cities__contentLinks__content'
        return State.objects.annotate(
            newsCount=live_count(relation, StoryType.NEWS), groundReportCount=live_count(relation, StoryType.GROUND_REPORT),
        ).prefetch_related('cities').order_by('name')


class CityViewSet(PublicViewSet):
    queryset = City.objects.order_by('name')
    serializer_class = CitySerializer
    filterset_fields = ['state']


class SiteSettingViewSet(PublicViewSet):
    queryset = SiteSetting.objects.order_by('key')
    serializer_class = SiteSettingSerializer
    lookup_field = 'key'


class SocialLinkViewSet(PublicViewSet):
    queryset = SocialLink.objects.filter(isActive=True).order_by('platform')
    serializer_class = SocialLinkSerializer


class PageviewSerializer(serializers.Serializer):
    path = serializers.RegexField(r'^/[^\s?#]*$', max_length=500)
    referrer = serializers.CharField(max_length=255, required=False, allow_blank=True)
    country = serializers.RegexField(r'^[A-Z]{2}$', required=False, allow_blank=True)


class TrackView(APIView):
    """
    Counts one page view. No name, address or IP is stored: visitors are told
    apart only by a keyed hash that changes every day and cannot be reversed.
    """
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [PublicFormThrottle]
    throttle_scope = 'track'

    def post(self, request):
        serializer = PageviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        agent = request.META.get('HTTP_X_VISITOR_AGENT', '') if from_our_website(request) else request.META.get('HTTP_USER_AGENT', '')
        visitor = f'{timezone.now():%Y-%m-%d}|{client_ip(request)}|{agent}'
        AnalyticsEvent.objects.create(
            eventType='pageview', path=data['path'], referrer=data.get('referrer', ''), country=data.get('country', ''),
            visitorHash=hmac.new(settings.SECRET_KEY.encode(), visitor.encode(), hashlib.sha256).hexdigest()[:32],
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
