import logging
import re

from django.db import transaction
from django.http import HttpResponse, StreamingHttpResponse
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from cms.throttles import PublicFormThrottle, client_ip

from . import media as files
from . import quality, workflow
from .models import NewsletterSubscriber, ScanResult, SubmissionMessage
from .serializers import ContactSubmissionSerializer, NewsletterSubscriberSerializer, NewsSubmissionSerializer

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


def read_files(request):
    """Checks every attached file. Returns the prepared files and whether an empty one was sent."""
    uploads = request.FILES.getlist('media')
    try:
        files.check_batch(uploads)
        return [files.prepare(upload.name, upload.read()) for upload in uploads if upload.size], any(not upload.size for upload in uploads)
    except files.MediaError as error:
        raise ValidationError({'media': [str(error)]}) from error


class NewsSubmissionViewSet(PublicFormViewSet):
    """Readers send news here. There is no way to read submissions back: the public site shows only articles."""
    serializer_class = NewsSubmissionSerializer
    parser_classes = (MultiPartParser, FormParser, JSONParser)
    throttle_scope = 'submission'

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        prepared, had_empty_file = read_files(request)
        extra_flags = []
        if had_empty_file:
            extra_flags.append('empty_media')
        # People cannot see this field; programs that fill in every field do.
        if str(request.data.get('website') or '').strip():
            extra_flags.append('robot')
        with transaction.atomic():
            submission = serializer.save(ipHash=quality.ip_hash(client_ip(request)))
            for item in prepared:
                files.store(submission, item)
            quality.review(submission, [item[0].sha256 for item in prepared], extra_flags)
        logger.info('Submission %s saved with %d files', submission.ref, len(prepared))
        return Response({'detail': self.received_message}, status=status.HTTP_201_CREATED)


class SubmissionReplyView(APIView):
    """The sender answers the newsroom's question through the private link in the message."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [PublicFormThrottle]
    throttle_scope = 'submission'
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def post(self, request):
        submission = workflow.submission_from_reply_token(str(request.data.get('token') or ''))
        if not submission:
            return Response({'detail': 'This link has expired or was already answered. Please send your news again from the main form.'}, status=404)
        text = str(request.data.get('message') or '').strip()[:5000]
        prepared, _ = read_files(request)
        if not text and not prepared:
            raise ValidationError({'message': ['Write an answer or add a photo or video.']})
        if submission.media.count() + len(prepared) > 20:
            raise ValidationError({'media': ['There are already too many files on this submission.']})
        with transaction.atomic():
            for item in prepared:
                files.store(submission, item)
            SubmissionMessage.objects.create(submission=submission, fromSender=True, text=text or 'Sent more photos or videos')
            submission.replyWaiting = True
            submission.save(update_fields=['replyWaiting'])
        return Response({'detail': 'Thank you. We have received it.'}, status=status.HTTP_201_CREATED)


def _chunks(handle, remaining):
    with handle:
        while remaining > 0:
            part = handle.read(min(65536, remaining))
            if not part:
                return
            remaining -= len(part)
            yield part


class SubmissionMediaView(APIView):
    """Sends one private file to whoever holds a signed link. Links are made for staff and stop working after 10 minutes."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, token):
        found = files.media_from_token(token)
        field = found and (found[0].file if found[1] else found[0].cleanFile)
        if not field or found[0].scan == ScanResult.INFECTED:
            return HttpResponse('This link has expired. Go back and open the file again.', status=404, content_type='text/plain')
        media, original, name = found
        try:
            handle, size = field.open('rb'), field.size
        except FileNotFoundError:
            logger.error('Submission file %s is missing on disk', media.pk)
            return HttpResponse('This file is missing.', status=404, content_type='text/plain')

        # Browsers ask for videos in pieces, and Safari plays nothing without this.
        start, end = 0, size - 1
        wanted = re.fullmatch(r'bytes=(\d*)-(\d*)', request.headers.get('Range', ''))
        partial = bool(wanted and (wanted[1] or wanted[2]))
        if partial:
            if wanted[1]:
                start, end = int(wanted[1]), min(int(wanted[2] or end), end)
            else:
                start = max(0, size - int(wanted[2]))
            if start > end:
                handle.close()
                return HttpResponse(status=416, headers={'Content-Range': f'bytes */{size}'})
            handle.seek(start)

        extension = field.name.rsplit('.', 1)[-1]
        types = {value: key for key, value in files.EXTENSIONS.items()}
        response = StreamingHttpResponse(_chunks(handle, end - start + 1), status=206 if partial else 200, content_type=types[extension])
        response['Content-Length'] = end - start + 1
        response['Accept-Ranges'] = 'bytes'
        if partial:
            response['Content-Range'] = f'bytes {start}-{end}/{size}'
        response['Content-Disposition'] = f'attachment; filename="{name}"' if name else 'inline'
        response['Cache-Control'] = 'private, no-store'
        response['X-Robots-Tag'] = 'noindex'
        return response


class ContactSubmissionViewSet(PublicFormViewSet):
    serializer_class = ContactSubmissionSerializer
    throttle_scope = 'contact'
