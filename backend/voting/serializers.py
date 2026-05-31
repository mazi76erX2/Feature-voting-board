from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Idea


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email"]


class IdeaSerializer(serializers.ModelSerializer):
    created_by = UserSerializer(read_only=True)
    vote_count = serializers.IntegerField(read_only=True)
    has_voted = serializers.SerializerMethodField()

    class Meta:
        model = Idea
        fields = [
            "id",
            "title",
            "description",
            "vote_count",
            "has_voted",
            "created_at",
            "created_by",
        ]
        read_only_fields = [
            "id",
            "title",
            "description",
            "vote_count",
            "created_at",
            "created_by",
        ]

    def get_has_voted(self, obj) -> bool:
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            return obj.votes.filter(user=request.user).exists()
        return False


class IdeaCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Idea
        fields = [
            "title",
            "description",
        ]

    def validate_title(self, value) -> str:
        if not value.strip():
            raise serializers.ValidationError("Title cannot be blank.")
        return value.strip()

    def validate_description(self, value) -> str:
        if not value.strip():
            raise serializers.ValidationError("Description cannot be blank.")
        return value.strip()
