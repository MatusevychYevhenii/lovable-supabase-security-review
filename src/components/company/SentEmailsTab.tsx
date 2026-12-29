import { useQuery } from "@tanstack/react-query";

import { sentEmailsQuery } from "@/lib/queries";

import { formatDate, ListState } from "./ListState";

export function SentEmailsTab({ companyId }: { companyId: string }) {
  const emails = useQuery(sentEmailsQuery(companyId));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Emails the assistant wrote for this team. They are saved here and not delivered.
      </p>
      <ListState
        isPending={emails.isPending}
        error={emails.error}
        isEmpty={emails.data?.length === 0}
        emptyText="No emails yet. Ask the assistant to email someone."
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
    </div>
  );
}
