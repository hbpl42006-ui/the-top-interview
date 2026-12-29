import logging

from rest_framework import serializers
from .models import NewsletterSubscriber, NewsSubmission, ContactSubmission
from core.cloudinary_uploads import upload_media_asset

logger = logging.getLogger(__name__)

class NewsletterSubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ('email',)
        # An address that is already subscribed is not an error (see the view).
        extra_kwargs = {'email': {'validators': []}}

class NewsSubmissionSerializer(serializers.ModelSerializer):
    media = serializers.FileField(write_only=True, required=False, allow_null=True)

    description = serializers.CharField(min_length=10, max_length=5000)

    class Meta:
        model = NewsSubmission
        fields = ('source', 'name', 'contact', 'location', 'category', 'description', 'mediaUrl', 'media')

    def validate_mediaUrl(self, value):
        if value and not value.startswith('https://'):
            raise serializers.ValidationError('Links must start with https://')
        return value

    def create(self, validated_data):
        uploaded = validated_data.pop('media', None)
        logger.info(
            "News submission media received: %s%s",
            bool(uploaded),
            f" ({uploaded.name}, {uploaded.content_type}, {uploaded.size} bytes)" if uploaded else "",
        )
        if uploaded:
            try:
                validated_data['mediaUrl'] = upload_media_asset(uploaded, 'submissions')
            except Exception as exc:
                raise serializers.ValidationError({'media': [str(exc)]}) from exc
            logger.info("News submission Cloudinary upload succeeded: secure URL assigned")
        submission = NewsSubmission.objects.create(**validated_data)
        logger.info("News submission saved with media URL: %s", bool(submission.mediaUrl))
        return submission

class PublicVoiceSerializer(serializers.ModelSerializer):
    """A published reader story. Never add `contact` here."""
    class Meta:
        model = NewsSubmission
        fields = ('id', 'source', 'name', 'location', 'category', 'description', 'mediaUrl', 'status', 'submittedAt')

class ContactSubmissionSerializer(serializers.ModelSerializer):
    message = serializers.CharField(min_length=5, max_length=5000)

    class Meta:
        model = ContactSubmission
        fields = ('name', 'email', 'department', 'message')
