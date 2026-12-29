from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CategoryViewSet, TagViewSet, StateViewSet, CityViewSet, SiteSettingViewSet, SocialLinkViewSet, TrackView

router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='categories')
router.register(r'tags', TagViewSet, basename='tags')
router.register(r'states', StateViewSet, basename='states')
router.register(r'cities', CityViewSet, basename='cities')
router.register(r'settings', SiteSettingViewSet, basename='settings')
router.register(r'social-links', SocialLinkViewSet, basename='social-links')

urlpatterns = [
    path('track/', TrackView.as_view(), name='track'),
    path('', include(router.urls)),
]
