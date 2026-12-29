from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    NewsletterSubscriberViewSet, NewsSubmissionViewSet, ContactSubmissionViewSet
)

router = DefaultRouter()
router.register(r'newsletter', NewsletterSubscriberViewSet, basename='newsletter')
router.register(r'news-tips', NewsSubmissionViewSet, basename='news-tips')
router.register(r'contact', ContactSubmissionViewSet, basename='contact')

urlpatterns = [
    path('', include(router.urls)),
]
