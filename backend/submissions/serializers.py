from django.utils import timezone
from rest_framework import serializers

from .models import ContactSubmission, NewsletterSubscriber, NewsSubmission
from .quality import MIN_TEXT


class NewsletterSubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ('email',)
        # An address that is already subscribed is not an error (see the view).
        extra_kwargs = {'email': {'validators': []}}


class NewsSubmissionSerializer(serializers.ModelSerializer):
    description = serializers.CharField(max_length=5000)
    consent = serializers.BooleanField(write_only=True)
    creditName = serializers.BooleanField(required=False, default=False)

    class Meta:
        model = NewsSubmission
        fields = ('name', 'contact', 'location', 'category', 'description', 'creditName', 'consent')

    def validate_description(self, value):
        if len(value.strip()) < MIN_TEXT:
            raise serializers.ValidationError(f'Please write at least {MIN_TEXT} letters: what happened, where and when.')
        return value

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError('Please confirm that this is true to your knowledge.')
        return value

    def create(self, validated_data):
        validated_data.pop('consent')
        return super().create({**validated_data, 'consentAt': timezone.now()})


class ContactSubmissionSerializer(serializers.ModelSerializer):
    message = serializers.CharField(min_length=5, max_length=5000)

    class Meta:
        model = ContactSubmission
        fields = ('name', 'email', 'department', 'message')
