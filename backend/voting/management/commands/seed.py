from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from voting.models import Idea, Vote


class Command(BaseCommand):
    help = "Seed the database with a demo user and sample ideas."

    def handle(self, *args: object, **options: object) -> None:
        user, created = User.objects.get_or_create(username="demo")
        if created:
            user.set_password("demo1234")
            user.email = "demo@example.com"
            user.save()
            self.stdout.write(self.style.SUCCESS("Created user: demo / demo1234"))
        else:
            self.stdout.write("User demo already exists.")

        user2, user2_created = User.objects.get_or_create(username="alice")
        if user2_created:
            user2.set_password("alice1234")
            user2.save()

        ideas_data = [
            ("Dark mode", "Add a dark mode theme across the whole app."),
            ("Export to CSV", "Let users export their data to CSV from the dashboard."),
            ("Keyboard shortcuts", "Add keyboard shortcuts for common actions."),
            (
                "Email notifications",
                "Notify users by email when their idea gets a vote.",
            ),
        ]

        for title, desc in ideas_data:
            Idea.objects.get_or_create(
                title=title, defaults={"description": desc, "created_by": user}
            )

        idea1 = Idea.objects.get(title="Dark mode")
        idea2 = Idea.objects.get(title="Export to CSV")
        Vote.objects.get_or_create(idea=idea1, user=user2)
        Vote.objects.get_or_create(idea=idea2, user=user)
        Vote.objects.get_or_create(idea=idea2, user=user2)

        self.stdout.write(self.style.SUCCESS("Seed complete."))
