from rest_framework import serializers
from .models import Guest, Podcast, PodcastEpisode, Video

class GuestSerializer(serializers.ModelSerializer):
    class Meta:
        model = Guest
        fields = '__all__'

class PodcastSerializer(serializers.ModelSerializer):
    class Meta:
        model = Podcast
        fields = '__all__'

class PublishedStatus(serializers.Field):
    """Scheduled items whose time has come count as published."""
    def __init__(self, **kwargs):
        super().__init__(source='*', read_only=True, **kwargs)

    def to_representation(self, obj):
        return 'PUBLISHED'

class PodcastEpisodeSerializer(serializers.ModelSerializer):
    status = PublishedStatus()

    class Meta:
        model = PodcastEpisode
        fields = '__all__'

class VideoSerializer(serializers.ModelSerializer):
    status = PublishedStatus()

    class Meta:
        model = Video
        fields = '__all__'
