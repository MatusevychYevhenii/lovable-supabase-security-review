import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { emailDraftsQuery, sentEmailsQuery } from "@/lib/queries";
import { supabase } from "@/lib/supabase";

import { formatDate, ListState } from "./ListState";

export function SentEmailsTab({ companyId, userId }: { companyId: string; userId: string }) {
  const queryClient = useQueryClient();
  const drafts = useQuery(emailDraftsQuery(companyId));
  const emails = useQuery(sentEmailsQuery(companyId));
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["email-drafts", companyId] }),
      queryClient.invalidateQueries({ queryKey: ["sent-emails", companyId] }),
    ]);

  // The assistant only drafts. This button is the one place an email moves to the Sent list,
  // and the database moves each draft once.
  const send = useMutation({
    mutationFn: async (draftId: string) => {
      const { data, error } = await supabase.rpc("send_email_draft", { _draft_id: draftId });
      if (error) throw new Error(error.message);
      if (data !== true) throw new Error("This draft was already sent or removed.");
    },
    onSuccess: async () => {
      toast.success("Saved to Sent emails. No real email was delivered.");
      await refresh();
    },
    onError: async (error) => {
      toast.error(error.message);
      await refresh();
    },
  });

  const discard = useMutation({
    mutationFn: async (draftId: string) => {
      const { error } = await supabase
        .from("email_drafts")
        .delete()
        .eq("id", draftId)
        .eq("created_by", userId);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  const busy = send.isPending || discard.isPending;

  return (
    <div className="space-y-6">
      {drafts.data && drafts.data.length > 0 && (
        <section aria-label="Your drafts" className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Drafts the assistant wrote for you. Read each one before you send it.
          </p>
          <ul className="space-y-3">
            {drafts.data.map((draft) => (
              <li key={draft.id} className="rounded-lg border border-dashed bg-card p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <h3 className="truncate font-medium text-foreground">{draft.subject}</h3>
                  <span className="text-xs text-muted-foreground">Draft</span>
                </div>
                <p className="truncate text-xs text-muted-foreground">To: {draft.to_email}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{draft.body}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" disabled={busy} onClick={() => send.mutate(draft.id)}>
                    Send
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => discard.mutate(draft.id)}
                  >
                    Discard
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {drafts.error && (
        <p role="alert" className="text-sm text-destructive">
          Couldn't load your drafts: {drafts.error.message}
        </p>
      )}

      <section aria-label="Sent emails" className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Emails this team sent. They are saved here and not delivered.
        </p>
        <ListState
          isPending={emails.isPending}
          error={emails.error}
          isEmpty={emails.data?.length === 0}
          emptyText="No emails yet. Ask the assistant to draft one, then send it here."
        >
          <ul className="space-y-3">
            {emails.data?.map((email) => (
              <li key={email.id} className="rounded-lg border bg-card p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                  <h3 className="truncate font-medium text-foreground">{email.subject}</h3>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(email.created_at)}
                  </span>
                </div>
                <p className="truncate text-xs text-muted-foreground">To: {email.to_email}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{email.body}</p>
              </li>
            ))}
          </ul>
        </ListState>
      </section>
    </div>
  );
}
