# Solution: Design Notes and Trade-offs

## Overview

A vertical slice of a Feature Voting Board: Django REST Framework backend with JWT auth, React + TypeScript frontend with TanStack Router, TanStack Query, and Tailwind CSS v4. The goal was a correct, secure, end-to-end implementation prioritising completeness over breadth.

---

## Backend

### Auth: JWT via SimpleJWT

JWT over session/cookie auth because the React app and Django run on different ports in development. The Vite dev proxy handles that locally, but JWT also keeps the design portable to a production deployment with separate origins. Tokens are stored in `localStorage` on the client — acceptable for this scope; a production system would use `httpOnly` cookies to mitigate XSS risk.

### Django REST Framework

DRF over plain Django views: serializers handle validation and representation, permission classes handle auth guards, and status codes are handled consistently without boilerplate. The two views (`IdeaListCreateView`, `VoteView`) are intentionally thin.

### Data model and single-vote enforcement

The `Vote` model has a `UniqueConstraint(fields=['idea', 'user'])` at the database level. Duplicate votes are rejected at the DB layer even under concurrent requests — there is no application-level race condition. The view wraps `Vote.objects.create()` in `transaction.atomic()` so the resulting `IntegrityError` is caught cleanly without poisoning the surrounding transaction.

`vote_count` is a property on `Idea` that counts related `Vote` rows. The list view uses a `Count` annotation so sorting by popularity happens in a single SQL query (`ORDER BY vote_count_ann DESC`) rather than with N+1 queries.

### Sorting

`GET /api/ideas/?sort=popular` orders by `vote_count_ann DESC, created_at DESC`. `GET /api/ideas/?sort=newest` (default) orders by `created_at DESC`. Sorting is server-side; the client simply passes a query parameter.

### The single test

`SingleVotePerUserTest.test_single_vote_per_user_per_idea` verifies:
1. First vote returns 201 and one `Vote` row exists in the DB.
2. A duplicate API call returns 409 and no second row is created.
3. The DB constraint itself raises `IntegrityError` when bypassing the API directly — tested via `transaction.atomic()` as a savepoint so the outer test transaction stays clean.
4. A different user can vote for the same idea without issue.

---

## Frontend

### TypeScript

All frontend code is strict TypeScript. The `Idea`, `User`, `SortOrder`, and `LoginResponse` types are defined once in `lib/api.ts` and imported wherever needed. The router's type registration (`declare module "@tanstack/react-router"`) gives fully typed `useNavigate`, `redirect`, and `Link` calls.

### TanStack Router (file-based)

The Vite plugin (`TanStackRouterVite`) scans `src/routes/` at build time and generates `routeTree.gen.ts` automatically. Routes never need to be manually registered.

The auth guard on `/` uses `beforeLoad()`, which runs before the component renders and throws `redirect({ to: "/login" })` if the user is not authenticated. This is the idiomatic TanStack Router pattern — the redirect happens at the routing layer, not inside a `useEffect`.

`routeTree.gen.ts` is committed to the repo so `npm run dev` works on a fresh clone without needing a prior build step. The plugin regenerates it whenever route files are added or renamed.

### TanStack Query — cache patching over refetching

Votes and new ideas update the local cache directly rather than triggering a refetch:

- **Vote/unvote:** `useMutation.onSuccess` receives the updated `Idea` from the server and calls `queryClient.setQueryData` to patch that idea into both the `newest` and `popular` caches simultaneously. The UI reflects the server's authoritative state with no extra round-trip.
- **New idea:** the returned idea is prepended into both sort-order caches via `setQueryData`, so it appears immediately regardless of which sort view is active.

The query key factory in `lib/queryKeys.ts` uses `as const` so cache lookups are type-safe across the codebase.

### Auth event bus

Rather than a global state library, auth state is kept in `localStorage` and changes are broadcast via a custom DOM event (`fvb:auth-change`). The root layout listens for this event to re-read the username and update the header. This is lightweight and avoids adding a context or store for a single piece of state.

### Tailwind CSS v4

Configured as a Vite plugin (`@tailwindcss/vite`) — no `tailwind.config.js` needed. The single `@import "tailwindcss"` in `index.css` is all that is required. Custom theme tokens (e.g. `--color-brand`) live in an `@theme {}` block in the same file.

---

## Known limitations and future improvements

- **No token refresh flow:** the access token has a 1-day lifetime for convenience. A production app would intercept 401 responses and silently exchange the refresh token for a new access token.
- **No pagination:** the list endpoint returns all ideas. A cursor or page-based endpoint would be needed at scale, paired with TanStack Query's `useInfiniteQuery`.
- **SQLite:** appropriate for development and this scope. A production deployment would use PostgreSQL.
- **localStorage for tokens:** vulnerable to XSS. Production should use `httpOnly` session cookies.
- **No optimistic voting:** votes reflect the server response, not a local prediction. Adding optimistic updates via `onMutate` + `onError` rollback would improve perceived latency, but adds complexity not warranted here.

---

## Bonus enhancement

Not implemented. The brief asks for exactly one; I chose to invest the time in correctness and completeness of the core slice instead.
