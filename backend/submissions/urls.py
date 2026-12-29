from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import (
    ContactSubmissionViewSet, NewsletterSubscriberViewSet, NewsSubmissionViewSet, SubmissionMediaView, SubmissionReplyView,
)

router = SimpleRouter()
router.register(r'newsletter', NewsletterSubscriberViewSet, basename='newsletter')
router.register(r'news-tips', NewsSubmissionViewSet, basename='news-tips')
router.register(r'contact', ContactSubmissionViewSet, basename='contact')

urlpatterns = [
    path('replies/', SubmissionReplyView.as_view(), name='submission-reply'),
    path('media/<str:token>/', SubmissionMediaView.as_view(), name='submission-media'),
    path('', include(router.urls)),
]
