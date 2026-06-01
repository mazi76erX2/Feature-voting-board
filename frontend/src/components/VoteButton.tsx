import type { Idea } from "@/lib/api";

interface VoteButtonProps {
  idea: Idea;
  isPending: boolean;
  onVote: (idea: Idea) => void;
}

export function VoteButton({ idea, isPending, onVote }: VoteButtonProps) {
  return (
    <button
      onClick={() => onVote(idea)}
      disabled={isPending}
      title={idea.has_voted ? "Unvote" : "Vote"}
      className={[
        "flex flex-col items-center gap-0.5 min-w-[52px] rounded-xl border px-3 py-2 transition-all cursor-pointer",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        idea.has_voted
          ? "bg-indigo-50 border-indigo-500 text-indigo-600"
          : "border-gray-200 text-gray-500 hover:border-indigo-400 hover:text-indigo-600",
      ].join(" ")}
    >
      <span className="text-base leading-none">{idea.has_voted ? "▲" : "△"}</span>
      <span className="text-xs font-bold">{idea.vote_count}</span>
    </button>
  );
}
