import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { Logo } from "@/components/Logo";
import { TryDemoButton } from "@/components/TryDemoButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — PlanPebble" },
      { name: "description", content: "Sign in or create your PlanPebble account." },
      { property: "og:title", content: "Sign in — PlanPebble" },
      { property: "og:description", content: "Sign in or create your PlanPebble account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const credentials = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(255),
  password: z.string().min(8, "Use at least 8 characters.").max(72),
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = credentials.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your email and password.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
        if (signInError) {
          setError(signInError.message);
          return;
        }
        await navigate({ to: "/dashboard" });
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          ...parsed.data,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data.session) await navigate({ to: "/dashboard" });
        else setConfirmEmail(parsed.data.email);
      }
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center bg-background px-4 pt-16">
      <Link to="/" aria-label="PlanPebble home">
        <Logo />
      </Link>
      <div className="mt-8 w-full max-w-sm rounded-lg border bg-card p-6">
        {!isSupabaseConfigured && (
          <p className="mb-4 rounded-md bg-warning px-3 py-2 text-sm text-warning-foreground">
            The backend isn't connected yet, so signing in won't work for now.
          </p>
        )}
        {confirmEmail ? (
          <div>
            <h1 className="text-lg font-semibold text-foreground">Check your email</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We sent a confirmation link to {confirmEmail}. Open it, then come back and sign in.
            </p>
            <Button
              variant="outline"
              className="mt-4 w-full"
              onClick={() => {
                setConfirmEmail(null);
                setMode("signin");
              }}
            >
              Back to sign in
            </Button>
          </div>
        ) : (
          <>
            <Tabs
              value={mode}
              onValueChange={(value) => {
                setMode(value === "signup" ? "signup" : "signin");
                setError(null);
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Sign up</TabsTrigger>
              </TabsList>
            </Tabs>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
              </Button>
            </form>
          </>
        )}
      </div>
      <div className="mt-6 w-full max-w-sm text-center">
        <p className="text-sm text-muted-foreground">Just looking? No email needed.</p>
        <TryDemoButton
          variant="outline"
          className="mt-2"
          onStarted={(companyId) =>
            navigate({ to: "/companies/$companyId", params: { companyId } })
          }
        />
      </div>
    </div>
  );
}
