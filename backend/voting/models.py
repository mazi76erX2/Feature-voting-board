from django.contrib.auth.models import User
from django.db import models
from django.db.models import UniqueConstraint


class Idea(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(User, on_delete=models.CASCADE)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Idea"
        verbose_name_plural = "Ideas"

    @property
    def vote_count(self) -> int:
        return self.votes.count()

    def __str__(self) -> str:
        return self.title


class Vote(models.Model):
    idea = models.ForeignKey(Idea, on_delete=models.CASCADE, related_name="votes")
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="votes")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        # Enforce one vote per user per idea
        constraints = [
            UniqueConstraint(
                fields=["idea", "user"], name="unique_vote_per_user_per_idea"
            )
        ]
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"{self.user.username} voted for {self.idea.title}"
