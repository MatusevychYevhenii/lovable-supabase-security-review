import { createFileRoute, Link } from "@tanstack/react-router";

import { Logo } from "@/components/Logo";
import { ReviewContent } from "@/components/security-review/ReviewContent";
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
        <ReviewContent />
      </main>
    </div>
  );
}
