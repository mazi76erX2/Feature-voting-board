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
import { useState } from "react";
import {
  fetchIdeas,
  castVote,
  removeVote,
  type Idea,
  type SortOrder,
} from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { isAuthenticated } from "@/lib/auth";
import { IdeaCard } from "@/components/IdeaCard";
import { NewIdeaForm } from "@/components/NewIdeaForm";
import { Spinner } from "@/components/Spinner";

// Route guard

export const Route = createFileRoute("/")({
  beforeLoad() {
    if (!isAuthenticated()) {
      throw redirect({ to: "/login" });
    }
  },
  component: IdeasPage,
});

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
