from rest_framework import serializers
from .models import Category, Tag, State, City, SiteSetting, SocialLink

class CategorySerializer(serializers.ModelSerializer):
    storyCount = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = '__all__'

class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = '__all__'

class CitySerializer(serializers.ModelSerializer):
    class Meta:
        model = City
        fields = '__all__'

class StateSerializer(serializers.ModelSerializer):
    cities = CitySerializer(many=True, read_only=True)
    storyCount = serializers.SerializerMethodField()

    class Meta:
        model = State
        fields = '__all__'

    def get_storyCount(self, obj):
        return (
            getattr(obj, 'newsCount', 0)
            + getattr(obj, 'groundReportCount', 0)
        )

class SiteSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSetting
        fields = '__all__'

class SocialLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = SocialLink
        fields = '__all__'
