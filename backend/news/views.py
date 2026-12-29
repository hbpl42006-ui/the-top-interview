from rest_framework import mixins, permissions, status, viewsets
from rest_framework.response import Response

from cms.models import StoryType
from cms.public import (  # noqa: F401  (used by news.urls)
    GroundReportViewSet, NewsViewSet as NewsArticleViewSet, SpecialReportViewSet, live_count,
)
from cms.throttles import PublicFormThrottle

from .models import Comment, CommentStatus, Reporter, TeamMember
from .serializers import PublicCommentSerializer, ReporterSerializer, TeamMemberSerializer


class ReporterViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ReporterSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    lookup_field = 'slug'
    filterset_fields = ['slug']

    def get_queryset(self):
        return Reporter.objects.select_related('location__state').annotate(
            articleCount=live_count('contents', StoryType.NEWS),
            groundReportCount=live_count('contents', StoryType.GROUND_REPORT),
            interviewCount=live_count('contents', StoryType.INTERVIEW),
        ).order_by('name')


class TeamMemberViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = TeamMember.objects.filter(isActive=True).order_by('displayOrder', 'name')
    serializer_class = TeamMemberSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []


class CommentViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    """Readers see approved comments and can send a new one, which waits for approval."""
    serializer_class = PublicCommentSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [PublicFormThrottle]
    throttle_scope = 'comment'
    filter_backends = []

    def get_queryset(self):
        queryset = Comment.objects.filter(status=CommentStatus.APPROVED, content__isnull=False).order_by('-createdAt')
        article = self.request.query_params.get('article')
        return queryset.filter(content_id=article) if article else queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(status=CommentStatus.PENDING)
        return Response({'detail': 'Your comment was sent for review.'}, status=status.HTTP_201_CREATED)
