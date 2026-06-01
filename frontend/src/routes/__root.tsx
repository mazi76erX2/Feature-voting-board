import { createRootRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getUsername, isAuthenticated, logout } from "@/lib/auth";

function RootLayout() {
  const navigate = useNavigate();
  const [username, setUsername] = useState<string | null>(getUsername());

  // Re-read auth state whenever the custom event fires
  useEffect(() => {
    const sync = () => setUsername(getUsername());
    window.addEventListener("fvb:auth-change", sync);
    return () => window.removeEventListener("fvb:auth-change", sync);
  }, []);

  function handleLogout() {
    logout();
    setUsername(null);
    void navigate({ to: "/login" });
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-indigo-900 text-white px-6 py-3 flex items-center justify-between shadow-md">
        <h1 className="text-lg font-bold tracking-tight">Feature Voting Board</h1>
        {isAuthenticated() && username && (
          <div className="flex items-center gap-4">
            <span className="text-sm text-indigo-200">👤 {username}</span>
            <button
              onClick={handleLogout}
              className="text-sm border border-indigo-400 rounded-md px-3 py-1 hover:bg-indigo-800 transition-colors cursor-pointer"
            >
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

export const Route = createRootRoute({
  component: RootLayout,
});
