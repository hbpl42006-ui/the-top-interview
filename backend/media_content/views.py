from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from cms.public import InterviewViewSet  # noqa: F401  (used by media_content.urls)

from .models import Guest, Podcast, PodcastEpisode, Video
from .serializers import GuestSerializer, PodcastEpisodeSerializer, PodcastSerializer, VideoSerializer


def due(queryset):
    """Published items, plus scheduled ones whose time has come."""
    now = timezone.now()
    return queryset.filter(
        (Q(status='PUBLISHED') & (Q(publishedAt__lte=now) | Q(publishedAt__isnull=True))) | Q(status='SCHEDULED', publishedAt__lte=now)
    )


class PublicViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    lookup_field = 'slug'


class GuestViewSet(PublicViewSet):
    queryset = Guest.objects.order_by('name')
    serializer_class = GuestSerializer


class PodcastViewSet(PublicViewSet):
    queryset = Podcast.objects.order_by('createdAt')
    serializer_class = PodcastSerializer


class PodcastEpisodeViewSet(PublicViewSet):
    serializer_class = PodcastEpisodeSerializer

    def get_queryset(self):
        return due(PodcastEpisode.objects.order_by('-publishedAt'))


class VideoViewSet(PublicViewSet):
    serializer_class = VideoSerializer

    def get_queryset(self):
        return due(Video.objects.order_by('-publishedAt'))

    @action(detail=False, methods=['get'])
    def hidden(self, request):
        """YouTube ids an editor has hidden, so the synced list can leave them out."""
        visible = due(Video.objects.all()).values('youtubeId')
        return Response(list(Video.objects.exclude(youtubeId__in=visible).values_list('youtubeId', flat=True)))
