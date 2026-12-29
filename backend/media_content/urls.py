from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    GuestViewSet, InterviewViewSet, PodcastViewSet, 
    PodcastEpisodeViewSet, VideoViewSet
)

router = DefaultRouter()
router.register(r'guests', GuestViewSet, basename='guests')
router.register(r'interviews', InterviewViewSet, basename='interviews')
router.register(r'podcasts', PodcastViewSet, basename='podcasts')
router.register(r'episodes', PodcastEpisodeViewSet, basename='episodes')
router.register(r'videos', VideoViewSet, basename='videos')

urlpatterns = [
    path('', include(router.urls)),
]
