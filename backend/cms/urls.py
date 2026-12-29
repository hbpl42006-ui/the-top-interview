from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views
from .public import PreviewView
from .submission_views import SubmissionViewSet

router = DefaultRouter()
router.register('content', views.ContentViewSet, basename='cms-content')
router.register('categories', views.CategoryAdminViewSet, basename='cms-category')
router.register('states', views.StateAdminViewSet, basename='cms-state')
router.register('reporters', views.ReporterAdminViewSet, basename='cms-reporter')
router.register('team', views.TeamMemberAdminViewSet, basename='cms-team')
router.register('users', views.UserAdminViewSet, basename='cms-user')
router.register('comments', views.CommentAdminViewSet, basename='cms-comment')
router.register('submissions', SubmissionViewSet, basename='cms-submission')
router.register('contact', views.ContactAdminViewSet, basename='cms-contact')
router.register('newsletter', views.SubscriberAdminViewSet, basename='cms-newsletter')
router.register('ads', views.AdvertisementAdminViewSet, basename='cms-ad')
router.register('episodes', views.EpisodeAdminViewSet, basename='cms-episode')
router.register('videos', views.VideoAdminViewSet, basename='cms-video')
router.register('audit', views.AuditLogView, basename='cms-audit')

urlpatterns = [
    path('me/', views.MeView.as_view()),
    path('preview/', PreviewView.as_view()),
    path('dashboard/', views.DashboardView.as_view()),
    path('', include(router.urls)),
]
