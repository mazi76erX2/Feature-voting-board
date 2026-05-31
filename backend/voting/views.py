from django.db import transaction
from django.db.models import Count
from django.db.utils import IntegrityError
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Idea, Vote
from .serializers import IdeaCreateSerializer, IdeaSerializer


class IdeaListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return IdeaCreateSerializer
        return IdeaSerializer

    def get_queryset(self):
        sort = self.request.query_params.get("sort", "newest")
        qs = Idea.objects.annotate(vote_count_ann=Count("votes"))
        if sort == "popular":
            return qs.order_by("-vote_count_ann", "-created_at")
        return qs.order_by("-created_at")

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["request"] = self.request
        return context

    def create(self, request, *args, **kwargs):
        serializer = IdeaCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        idea = serializer.save(created_by=request.user)
        out = IdeaSerializer(idea, context={"request": request})
        return Response(out.data, status=status.HTTP_201_CREATED)

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        serializer = IdeaSerializer(qs, many=True, context={"request": request})
        return Response(serializer.data)


class VoteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, idea_id):
        try:
            idea = Idea.objects.get(pk=idea_id)
        except Idea.DoesNotExist:
            return Response(
                {"detail": "Idea not found."}, status=status.HTTP_404_NOT_FOUND
            )

        try:
            # Savepoint prevents a caught integrity error from breaking
            # the outer transaction used by Django's TestCase.
            with transaction.atomic():
                Vote.objects.create(idea=idea, user=request.user)
        except IntegrityError:
            return Response(
                {"detail": "You have already voted for this idea."},
                status=status.HTTP_409_CONFLICT,
            )

        idea.refresh_from_db()
        out = IdeaSerializer(idea, context={"request": request})
        return Response(out.data, status=status.HTTP_201_CREATED)

    def delete(self, request, idea_id):
        try:
            idea = Idea.objects.get(pk=idea_id)
        except Idea.DoesNotExist:
            return Response(
                {"detail": "Idea not found."}, status=status.HTTP_404_NOT_FOUND
            )

        deleted, _ = Vote.objects.filter(idea=idea, user=request.user).delete()
        if not deleted:
            return Response(
                {"detail": "You have not voted for this idea."},
                status=status.HTTP_404_NOT_FOUND,
            )

        idea.refresh_from_db()
        out = IdeaSerializer(idea, context={"request": request})
        return Response(out.data, status=status.HTTP_200_OK)
