import {
  createFileRoute,
  useNavigate,
  redirect,
} from "@tanstack/react-router";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  fetchIdeas,
  createIdea,
  castVote,
  removeVote,
  type Idea,
  type SortOrder,
} from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { isAuthenticated } from "@/lib/auth";

// Route guard

export const Route = createFileRoute("/")({
  beforeLoad() {
    if (!isAuthenticated()) {
      throw redirect({ to: "/login" });
    }
  },
  component: IdeasPage,
});

// Spinner

function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="h-8 w-8 rounded-full border-2 border-gray-200 border-t-indigo-600 animate-spin" />
    </div>
  );
}

// Vote button

interface VoteButtonProps {
  idea: Idea;
  isPending: boolean;
  onVote: (idea: Idea) => void;
}

function VoteButton({ idea, isPending, onVote }: VoteButtonProps) {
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

// Idea card

interface IdeaCardProps {
  idea: Idea;
  pendingId: number | null;
  onVote: (idea: Idea) => void;
}

function IdeaCard({ idea, pendingId, onVote }: IdeaCardProps) {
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

// New idea form

interface NewIdeaFormProps {
  onCreated: (idea: Idea) => void;
}

function NewIdeaForm({ onCreated }: NewIdeaFormProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => createIdea(title.trim(), description.trim()),
    onSuccess(idea) {
      onCreated(idea);
      setTitle("");
      setDescription("");
      setOpen(false);
    },
    onError(err) {
      setError(err instanceof Error ? err.message : "Failed to create idea");
    },
  });

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
      >
        + New Idea
      </button>
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-indigo-100 p-5 mb-4">
      <h3 className="font-semibold text-gray-800 mb-4">Propose a new idea</h3>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Brief, descriptive title"
            required
            maxLength={255}
            autoFocus
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What problem does this solve?"
            required
            rows={3}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setError(null);
            }}
            className="text-sm border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg px-4 py-2 transition-colors cursor-pointer"
          >
            {mutation.isPending ? "Submitting…" : "Submit Idea"}
          </button>
        </div>
      </form>
    </div>
  );
}

// Ideas page

function IdeasPage() {
  const [sort, setSort] = useState<SortOrder>("newest");
  const [pendingVoteId, setPendingVoteId] = useState<number | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: ideas, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.ideas(sort),
    queryFn: () => fetchIdeas(sort),
    retry(failureCount, err) {
      // Don't retry on 401 — redirect to login instead
      if (err instanceof Error && err.message.includes("401")) return false;
      return failureCount < 2;
    },
  });

  // Redirect to login on 401
  if (isError && error instanceof Error && error.message.includes("401")) {
    void navigate({ to: "/login" });
  }

  const voteMutation = useMutation({
    mutationFn: (idea: Idea) =>
      idea.has_voted ? removeVote(idea.id) : castVote(idea.id),
    onMutate(idea) {
      setPendingVoteId(idea.id);
    },
    onSuccess(updated) {
      // Patch the single item in every sort-order cache that holds it
      for (const s of ["newest", "popular"] as SortOrder[]) {
        queryClient.setQueryData<Idea[]>(queryKeys.ideas(s), (prev) =>
          prev?.map((i) => (i.id === updated.id ? updated : i))
        );
      }
    },
    onError(err) {
      setBannerError(err instanceof Error ? err.message : "Vote failed");
    },
    onSettled() {
      setPendingVoteId(null);
    },
  });

  function handleIdeaCreated(idea: Idea) {
    // Prepend the new idea into both caches
    for (const s of ["newest", "popular"] as SortOrder[]) {
      queryClient.setQueryData<Idea[]>(queryKeys.ideas(s), (prev) =>
        prev ? [idea, ...prev] : [idea]
      );
    }
  }

  const sortBtn = (label: string, value: SortOrder) => (
    <button
      onClick={() => setSort(value)}
      className={[
        "px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer",
        sort === value
          ? "bg-indigo-600 text-white border-indigo-600"
          : "border-gray-300 text-gray-600 hover:border-indigo-400 hover:text-indigo-600",
      ].join(" ")}
    >
      {label}
    </button>
  );

  return (
    <div>
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 font-medium">Sort:</span>
          {sortBtn("Popular", "popular")}
          {sortBtn("Newest", "newest")}
        </div>
        <NewIdeaForm onCreated={handleIdeaCreated} />
      </div>

      {/* Error banner */}
      {bannerError && (
        <div className="flex items-center justify-between bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 mb-4 text-sm">
          <span>{bannerError}</span>
          <button
            onClick={() => setBannerError(null)}
            className="ml-4 text-red-400 hover:text-red-600 text-lg leading-none cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* States */}
      {isLoading && <Spinner />}

      {isError && !bannerError && (
        <p className="text-center text-sm text-red-500 py-8">
          {error instanceof Error ? error.message : "Failed to load ideas"}
        </p>
      )}

      {!isLoading && ideas?.length === 0 && (
        <div className="text-center text-gray-400 py-16">
          <p className="text-4xl mb-3">💡</p>
          <p className="text-sm">No ideas yet. Be the first to propose one!</p>
        </div>
      )}

      {/* Ideas list */}
      <div className="flex flex-col gap-3">
        {ideas?.map((idea) => (
          <IdeaCard
            key={idea.id}
            idea={idea}
            pendingId={pendingVoteId}
            onVote={(i) => voteMutation.mutate(i)}
          />
        ))}
      </div>
    </div>
  );
}
