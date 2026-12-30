"""The admin panel API at /api/cms/. Everything here except the preview needs a Super Admin."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views
from .public import PreviewView
from .staff_urls import register_shared, shared_urls

router = DefaultRouter()
register_shared(router)
router.register('reporters', views.ReporterAdminViewSet, basename='cms-reporter')
router.register('team', views.TeamMemberAdminViewSet, basename='cms-team')
router.register('users', views.UserAdminViewSet, basename='cms-user')
router.register('contact', views.ContactAdminViewSet, basename='cms-contact')
router.register('newsletter', views.SubscriberAdminViewSet, basename='cms-newsletter')
router.register('ads', views.AdvertisementAdminViewSet, basename='cms-ad')
router.register('audit', views.AuditLogView, basename='cms-audit')

urlpatterns = [
    path('preview/', PreviewView.as_view()),
    path('dashboard/', views.DashboardView.as_view()),
    path('alerts/', views.AlertsView.as_view()),
    path('system/', views.SystemView.as_view()),
    *shared_urls,
    path('', include(router.urls)),
]
