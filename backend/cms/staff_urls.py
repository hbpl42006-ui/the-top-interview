"""
The staff panel API at /api/staff/. Users, ads, newsletter, settings and the audit
log are not here at all: they exist only at /api/cms/.
"""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import staff_views, views
from .submission_views import SubmissionViewSet


def register_shared(router):
    """Newsroom work that both panels offer."""
    router.register('content', views.ContentViewSet, basename='cms-content')
    router.register('categories', views.CategoryAdminViewSet, basename='cms-category')
    router.register('states', views.StateAdminViewSet, basename='cms-state')
    router.register('comments', views.CommentAdminViewSet, basename='cms-comment')
    router.register('submissions', SubmissionViewSet, basename='cms-submission')
    router.register('episodes', views.EpisodeAdminViewSet, basename='cms-episode')
    router.register('videos', views.VideoAdminViewSet, basename='cms-video')
    router.register('media', staff_views.MediaLibraryViewSet, basename='cms-media')


shared_urls = [
    path('me/', views.MeView.as_view()),
    path('profile/', staff_views.ProfileView.as_view()),
    path('password/', staff_views.PasswordView.as_view()),
    path('highlights/', staff_views.HighlightsView.as_view()),
]

router = DefaultRouter()
register_shared(router)
router.register('reporters', staff_views.ReporterNamesViewSet, basename='staff-reporter')

urlpatterns = [
    path('dashboard/', staff_views.StaffDashboardView.as_view()),
    path('media/upload/', staff_views.MediaUploadView.as_view(), name='library-upload'),
    path('media/file/<str:token>/', staff_views.LibraryFileView.as_view(), name='library-file'),
    *shared_urls,
    path('', include(router.urls)),
]
