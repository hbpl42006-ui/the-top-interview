from rest_framework import serializers
from .models import User, Notification, Bookmark

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'name', 'email', 'role', 'image', 'createdAt', 'updatedAt', 'is_staff', 'is_active', 'is_superadmin', 'mustChangePassword')
        read_only_fields = ('id', 'createdAt', 'updatedAt', 'is_staff', 'is_active', 'is_superadmin', 'mustChangePassword')

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = '__all__'
        read_only_fields = ('id', 'createdAt')

class BookmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bookmark
        fields = '__all__'
        read_only_fields = ('id', 'createdAt')
