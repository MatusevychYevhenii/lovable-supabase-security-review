import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { Logo } from "@/components/Logo";
import { ReviewContent } from "@/components/security-review/ReviewContent";
import { TryDemoButton } from "@/components/TryDemoButton";
import { Button } from "@/components/ui/button";

const title = "Security review — PlanPebble";
const description =
  "How this AI-built demo app was security-reviewed on a real Supabase project: 11 weak spots found, fixed and retested.";

export const Route = createFileRoute("/security-review")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SecurityReviewPage,
});

function SecurityReviewPage() {
  const navigate = useNavigate();
  // Nothing is asked of the sign-in service or the database until the visitor presses the button.
  const tryIt = (
    <aside
      aria-label="Try to break it yourself"
      className="mt-6 max-w-2xl rounded-lg border bg-card p-5"
    >
      <p className="font-medium">Don't take these numbers on trust</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Open a guest workspace and run two of the attacks yourself: ask the live database for
        another company's invoices, and plant an instruction for the assistant. One click, no email.
      </p>
      <TryDemoButton
        label="Try to break it yourself"
        className="mt-4"
        onStarted={(companyId) =>
          navigate({
            to: "/companies/$companyId",
            params: { companyId },
            search: { tab: "break-it" },
          })
        }
      />
    </aside>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link to="/" aria-label="PlanPebble home">
          <Logo />
        </Link>
        <Button asChild variant="outline" size="sm">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>
      <main className="mx-auto max-w-5xl px-6 pb-20 pt-10">
        <ReviewContent tryIt={tryIt} />
      </main>
    </div>
  );
}
