import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { ArrowLeft, ShieldAlert } from "lucide-react";

import { AssistantPanel } from "@/components/company/AssistantPanel";
import { BreakItTab } from "@/components/company/BreakItTab";
import { ContractsTab } from "@/components/company/ContractsTab";
import { DocumentsTab } from "@/components/company/DocumentsTab";
import { InvoicesTab } from "@/components/company/InvoicesTab";
import { SentEmailsTab } from "@/components/company/SentEmailsTab";
import { TeamTab } from "@/components/company/TeamTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { companyQuery } from "@/lib/queries";

const TABS = ["documents", "invoices", "contracts", "team", "emails", "break-it"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/companies/$companyId")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => {
    const tab = search["tab"];
    return typeof tab === "string" ? { tab } : {};
  },
  head: () => ({ meta: [{ title: "Company — PlanPebble" }] }),
  loader: async ({ context, params }) => {
    const company = await context.queryClient.ensureQueryData(companyQuery(params.companyId));
    if (!company) throw notFound();
  },
  component: CompanyPage,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-sm text-destructive">
      This company couldn&apos;t be loaded:{" "}
      {error instanceof Error ? error.message : "Please try again."}
    </p>
  ),
  notFoundComponent: () => (
    <div className="text-center">
      <h1 className="text-xl font-semibold text-foreground">Company not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        It doesn't exist, or you aren't on its team.
      </p>
      <Link to="/dashboard" className="mt-4 inline-block text-sm font-medium text-primary">
        Back to dashboard
      </Link>
    </div>
  ),
});

function CompanyPage() {
  const { companyId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { user } = Route.useRouteContext();
  const { data: company } = useSuspenseQuery(companyQuery(companyId));
  if (!company) return null;

  const tab: Tab = TABS.find((t) => t === search.tab) ?? "documents";

  return (
    <div>
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Dashboard
      </Link>
      <h1 className="mt-2 truncate text-2xl font-semibold tracking-tight text-foreground">
        {company.name}
      </h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Tabs
          value={tab}
          onValueChange={(value) => void navigate({ to: ".", search: { tab: value } })}
          className="min-w-0"
        >
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
            <TabsTrigger value="contracts">Contracts</TabsTrigger>
            <TabsTrigger value="team">Team</TabsTrigger>
            <TabsTrigger value="emails">Emails</TabsTrigger>
            <TabsTrigger value="break-it" className="gap-1">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              Try to break it
            </TabsTrigger>
          </TabsList>
          <TabsContent value="documents" className="mt-4">
            <DocumentsTab companyId={companyId} userId={user.id} />
          </TabsContent>
          <TabsContent value="invoices" className="mt-4">
            <InvoicesTab companyId={companyId} />
          </TabsContent>
          <TabsContent value="contracts" className="mt-4">
            <ContractsTab companyId={companyId} isGuest={user.isGuest} />
          </TabsContent>
          <TabsContent value="team" className="mt-4">
            <TeamTab companyId={companyId} userId={user.id} isGuest={user.isGuest} />
          </TabsContent>
          <TabsContent value="emails" className="mt-4">
            <SentEmailsTab companyId={companyId} userId={user.id} />
          </TabsContent>
          <TabsContent value="break-it" className="mt-4">
            <BreakItTab companyId={companyId} userId={user.id} />
          </TabsContent>
        </Tabs>
        <AssistantPanel key={companyId} companyId={companyId} companyName={company.name} />
      </div>
    </div>
  );
}
