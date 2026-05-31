from django.urls import path

from .views import IdeaListCreateView, VoteView

urlpatterns = [
    path("ideas/", IdeaListCreateView.as_view(), name="idea-list-create"),
    path("ideas/<int:idea_id>/vote/", VoteView.as_view(), name="idea-vote"),
]
