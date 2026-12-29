from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ReporterViewSet, NewsArticleViewSet, GroundReportViewSet, 
    SpecialReportViewSet, TeamMemberViewSet, CommentViewSet
)

router = DefaultRouter()
router.register(r'reporters', ReporterViewSet, basename='reporters')
router.register(r'articles', NewsArticleViewSet, basename='articles')
router.register(r'ground-reports', GroundReportViewSet, basename='ground-reports')
router.register(r'special-reports', SpecialReportViewSet, basename='special-reports')
router.register(r'team', TeamMemberViewSet, basename='team')
router.register(r'comments', CommentViewSet, basename='comments')

urlpatterns = [
    path('', include(router.urls)),
]
