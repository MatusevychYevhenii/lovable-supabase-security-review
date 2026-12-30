import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useNavigate,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney, summarizeByCompany } from "@/lib/invoices";
import { allInvoicesQuery, companiesQuery, myInvitationsQuery } from "@/lib/queries";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — PlanPebble" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(companiesQuery),
      context.queryClient.ensureQueryData(allInvoicesQuery),
    ]);
  },
  component: Dashboard,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-sm text-destructive">
      Your companies couldn&apos;t be loaded:{" "}
      {error instanceof Error ? error.message : "Please try again."}
    </p>
  ),
  notFoundComponent: () => <p className="text-sm text-muted-foreground">Page not found.</p>,
});

function Dashboard() {
  const { user } = Route.useRouteContext();
  const { data: companies } = useSuspenseQuery(companiesQuery);
  const { data: invoices } = useSuspenseQuery(allInvoicesQuery);
  const totals = summarizeByCompany(invoices);

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Invoice totals for each company.</p>
        </div>
        {/* A guest has one workspace; the database refuses a second. */}
        {!(user.isGuest && companies.length > 0) && <NewCompanyDialog />}
      </div>

      <Invitations />

      {companies.length === 0 ? (
        <div className="mt-8 rounded-lg border border-dashed bg-card p-10 text-center">
          <h2 className="font-medium text-foreground">No companies yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a company workspace to get started. You'll be its owner.
          </p>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((company) => {
            const t = totals.get(company.id) ?? { count: 0, total: 0, overdue: 0 };
            return (
              <li key={company.id}>
                <Link
                  to="/companies/$companyId"
                  params={{ companyId: company.id }}
                  className="block rounded-lg border bg-card p-5 transition-colors hover:border-primary/50"
                >
                  <h2 className="truncate font-medium text-foreground">{company.name}</h2>
                  <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">Invoices</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">{t.count}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Total</dt>
                      <dd className="mt-0.5 font-semibold text-foreground">
                        {formatMoney(t.total)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Overdue</dt>
                      <dd
                        className={
                          t.overdue > 0
                            ? "mt-0.5 font-semibold text-destructive"
                            : "mt-0.5 font-semibold text-foreground"
                        }
                      >
                        {formatMoney(t.overdue)}
                      </dd>
                    </div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Invitations addressed to the signed-in person. Nobody joins a company without accepting. */
function Invitations() {
  const queryClient = useQueryClient();
  const invitations = useQuery(myInvitationsQuery);

  const answer = useMutation({
    mutationFn: async (input: { companyId: string; accept: boolean }) => {
      const { error } = input.accept
        ? await supabase.rpc("accept_invitation", { _company_id: input.companyId })
        : await supabase.rpc("decline_invitation", { _company_id: input.companyId });
      if (error) throw new Error(error.message);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-invitations"] }),
        queryClient.invalidateQueries({ queryKey: ["companies"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      ]),
    onError: (error) => toast.error(error.message),
  });

  if (!invitations.data || invitations.data.length === 0) return null;

  return (
    <section aria-label="Invitations" className="mt-6 rounded-lg border border-dashed bg-card p-4">
      <h2 className="text-sm font-medium text-foreground">Invitations</h2>
      <ul className="mt-2 divide-y">
        {invitations.data.map((invitation) => (
          <li
            key={invitation.company_id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2"
          >
            <p className="truncate text-sm text-foreground">
              You are invited to <span className="font-medium">{invitation.company_name}</span>
            </p>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                disabled={answer.isPending}
                onClick={() => answer.mutate({ companyId: invitation.company_id, accept: true })}
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={answer.isPending}
                onClick={() => answer.mutate({ companyId: invitation.company_id, accept: false })}
              >
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewCompanyDialog() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const create = useMutation({
    mutationFn: async (companyName: string) => {
      const { data, error } = await supabase.rpc("create_company", { _name: companyName });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: async (companyId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["companies"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      ]);
      setOpen(false);
      setName("");
      await navigate({ to: "/companies/$companyId", params: { companyId } });
    },
    onError: (error) => toast.error(error.message),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > 80) {
      toast.error("Give the company a name of up to 80 characters.");
      return;
    }
    create.mutate(trimmed);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" aria-hidden="true" />
          New company
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>New company</DialogTitle>
            <DialogDescription>
              You'll be the owner. It starts with a few invented sample documents and invoices.
            </DialogDescription>
          </DialogHeader>
          <div className="my-5 space-y-1.5">
            <Label htmlFor="company-name">Company name</Label>
            <Input
              id="company-name"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
