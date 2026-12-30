import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

// The session lives in the browser, so this part of the app renders there only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (!isSupabaseConfigured) throw redirect({ to: "/auth" });
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return {
      user: {
        id: data.user.id,
        email: data.user.email ?? "",
        // A guest is a Supabase anonymous user. The database decides what a guest may do; this only labels the screens.
        isGuest: data.user.is_anonymous === true,
      },
    };
  },
  component: AppLayout,
});

function AppLayout() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/dashboard" aria-label="Dashboard">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-56 truncate text-sm text-muted-foreground sm:inline">
              {user.isGuest ? "Guest session" : user.email}
            </span>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              {user.isGuest ? "End guest session" : "Sign out"}
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {user.isGuest && (
          <p
            role="note"
            className="mb-6 rounded-md border border-dashed bg-card px-3 py-2 text-sm text-muted-foreground"
          >
            You are a guest. This workspace is yours alone and temporary: if you end the session you
            can't come back to it. Guests have one workspace, no file uploads, no invitations and 20
            assistant questions a day. The "Try to break it" tab in your workspace runs two attacks
            from the security review.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}
