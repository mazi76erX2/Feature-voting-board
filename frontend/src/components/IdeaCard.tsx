import type { Idea } from "@/lib/api";
import { VoteButton } from "./VoteButton";

interface IdeaCardProps {
  idea: Idea;
  pendingId: number | null;
  onVote: (idea: Idea) => void;
}

export function IdeaCard({ idea, pendingId, onVote }: IdeaCardProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex gap-4 hover:shadow-md transition-shadow">
      <VoteButton
        idea={idea}
        isPending={pendingId === idea.id}
        onVote={onVote}
      />
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-gray-900 text-base leading-snug mb-1 truncate">
          {idea.title}
        </h3>
        <p className="text-sm text-gray-500 leading-relaxed mb-2 line-clamp-2">
          {idea.description}
        </p>
        <p className="text-xs text-gray-400">
          by <span className="font-medium">{idea.created_by.username}</span>
          {" · "}
          {new Date(idea.created_at).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
}
