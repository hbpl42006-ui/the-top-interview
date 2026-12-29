from rest_framework import serializers

from cms.models import Content

from .models import Comment, Reporter, TeamMember


class ReporterSerializer(serializers.ModelSerializer):
    location = serializers.SerializerMethodField()
    articleCount = serializers.IntegerField(read_only=True)
    groundReportCount = serializers.IntegerField(read_only=True)
    interviewCount = serializers.IntegerField(read_only=True)

    class Meta:
        model = Reporter
        # The linked login account is private.
        exclude = ('user',)

    def get_location(self, obj):
        if obj.location:
            return {'name': obj.location.name, 'state': {'name': obj.location.state.name if obj.location.state else ''}}
        return None


class TeamMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeamMember
        fields = '__all__'


class LiveStoryField(serializers.PrimaryKeyRelatedField):
    def get_queryset(self):
        return Content.objects.live()


class PublicCommentSerializer(serializers.ModelSerializer):
    article = LiveStoryField(source='content')
    name = serializers.CharField(min_length=2, max_length=100)
    message = serializers.CharField(min_length=2, max_length=2000)

    class Meta:
        model = Comment
        fields = ('id', 'article', 'name', 'message', 'status', 'createdAt')
        read_only_fields = ('id', 'status', 'createdAt')
