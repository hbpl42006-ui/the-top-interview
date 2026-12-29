import logging

from rest_framework import mixins, permissions, status, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from cms.throttles import PublicFormThrottle

from .models import NewsletterSubscriber, NewsSubmission, SubmissionSource, SubmissionStatus
from .serializers import ContactSubmissionSerializer, NewsletterSubscriberSerializer, NewsSubmissionSerializer, PublicVoiceSerializer

logger = logging.getLogger(__name__)


class PublicFormViewSet(mixins.CreateModelMixin, viewsets.GenericViewSet):
    """A form anyone can send. What was sent can only be read in the admin (/api/cms/)."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [PublicFormThrottle]
    filter_backends = []
    received_message = 'Thank you. We have received it.'

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'detail': self.received_message}, status=status.HTTP_201_CREATED)


class NewsletterSubscriberViewSet(PublicFormViewSet):
    serializer_class = NewsletterSubscriberSerializer
    throttle_scope = 'newsletter'
    received_message = 'You are subscribed.'

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Same answer for a new and an existing address, so nobody can test who is subscribed.
        email = serializer.validated_data['email'].lower()
        subscriber = NewsletterSubscriber.objects.filter(email__iexact=email).first()
        if not subscriber:
            NewsletterSubscriber.objects.create(email=email)
        elif not subscriber.isActive:
            subscriber.isActive = True
            subscriber.save(update_fields=['isActive'])
        return Response({'detail': self.received_message}, status=status.HTTP_201_CREATED)


class NewsSubmissionViewSet(mixins.ListModelMixin, PublicFormViewSet):
    """Readers send news here. The list shows only what an editor published, without contact details."""
    parser_classes = (MultiPartParser, FormParser, JSONParser)
    throttle_scope = 'submission'
    queryset = NewsSubmission.objects.filter(
        source=SubmissionSource.PUBLIC_VOICE, status=SubmissionStatus.PUBLISHED,
    ).order_by('-submittedAt')

    def get_serializer_class(self):
        return PublicVoiceSerializer if self.action == 'list' else NewsSubmissionSerializer


class ContactSubmissionViewSet(PublicFormViewSet):
    serializer_class = ContactSubmissionSerializer
    throttle_scope = 'contact'
