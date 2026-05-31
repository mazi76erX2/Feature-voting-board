from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import Idea, Vote


class SingleVotePerUserTest(TestCase):
    """Exactly one test: verifies the single-vote-per-user-per-idea rule."""

    def setUp(self) -> None:
        self.client = APIClient()
        self.user = User.objects.create_user(username="voter", password="testpass123")
        self.other_user = User.objects.create_user(
            username="other", password="testpass123"
        )
        self.idea = Idea.objects.create(
            title="Dark mode support",
            description="Add dark mode to the dashboard.",
            created_by=self.other_user,
        )

    def test_single_vote_per_user_per_idea(self) -> None:
        """
        A user can vote for an idea exactly once.
        - First vote succeeds (201).
        - Duplicate via API returns 409.
        - Duplicate via ORM raises IntegrityError (DB constraint).
        - A different user can still vote for the same idea.
        """
        self.client.force_authenticate(user=self.user)

        # First vote should succeed
        response = self.client.post(f"/api/ideas/{self.idea.pk}/vote/")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Vote.objects.filter(idea=self.idea, user=self.user).count(), 1)

        # Duplicate vote via API should be rejected
        response = self.client.post(f"/api/ideas/{self.idea.pk}/vote/")
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(Vote.objects.filter(idea=self.idea, user=self.user).count(), 1)

        # DB-level constraint also rejects duplicates directly
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Vote.objects.create(idea=self.idea, user=self.user)

        # A different user can vote for the same idea
        self.client.force_authenticate(user=self.other_user)
        response = self.client.post(f"/api/ideas/{self.idea.pk}/vote/")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Vote.objects.filter(idea=self.idea).count(), 2)
