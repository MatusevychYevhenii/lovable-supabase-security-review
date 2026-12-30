import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bot, FileText, Receipt, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { Logo } from "@/components/Logo";
import { TryDemoButton } from "@/components/TryDemoButton";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PlanPebble — client portal for small agencies" },
      {
        name: "description",
        content:
          "Keep each client company's documents, invoices and contracts in one tidy place, with an AI assistant to help. Demo app.",
      },
      { property: "og:title", content: "PlanPebble — client portal for small agencies" },
      {
        property: "og:description",
        content: "Documents, invoices, contracts and an AI assistant for each company. Demo app.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: Users, title: "Company workspaces", text: "Create a company, add teammates by email." },
  { icon: FileText, title: "Documents and contracts", text: "Notes and files, kept per company." },
  { icon: Receipt, title: "Invoice totals", text: "See what is open, paid and overdue." },
  { icon: Bot, title: "AI assistant", text: "Ask about a company's documents and invoices." },
];

function Index() {
  const navigate = useNavigate();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void supabase.auth.getSession().then(({ data }) => setSignedIn(data.session !== null));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <Button asChild variant="outline" size="sm">
          {signedIn ? <Link to="/dashboard">Open dashboard</Link> : <Link to="/auth">Sign in</Link>}
        </Button>
      </header>
      <main className="mx-auto max-w-5xl px-6 pb-20 pt-16">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          A calm client portal for small agencies.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          One workspace per company for documents, invoices and contract files, with an assistant
          that knows them.
        </p>
        <div className="mt-8 flex flex-wrap items-start gap-3">
          {signedIn ? (
            <Button asChild size="lg">
              <Link to="/dashboard">Open dashboard</Link>
            </Button>
          ) : (
            <TryDemoButton
              size="lg"
              onStarted={(companyId) =>
                navigate({ to: "/companies/$companyId", params: { companyId } })
              }
            />
          )}
          <Button asChild size="lg" variant="outline">
            <Link to="/security-review">How it was security-reviewed</Link>
          </Button>
        </div>
        {!signedIn && (
          <p className="mt-3 text-sm text-muted-foreground">
            One click, no email: you get a guest workspace of your own with invented sample data.
          </p>
        )}
        <ul className="mt-16 grid gap-4 sm:grid-cols-2">
          {features.map((feature) => (
            <li key={feature.title} className="rounded-lg border bg-card p-5">
              <feature.icon className="size-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 font-medium text-foreground">{feature.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{feature.text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
