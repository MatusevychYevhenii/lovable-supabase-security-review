import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { documentsQuery } from "@/lib/queries";
import { supabase } from "@/lib/supabase";

import { formatDate, ListState } from "./ListState";

export function DocumentsTab({ companyId, userId }: { companyId: string; userId: string }) {
  const queryClient = useQueryClient();
  const documents = useQuery(documentsQuery(companyId));
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["documents", companyId] });

  const add = useMutation({
    mutationFn: async (input: { title: string; body: string }) => {
      const { error } = await supabase
        .from("documents")
        .insert({ company_id: companyId, created_by: userId, ...input });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setTitle("");
      setBody("");
      await refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("documents").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: (error) => toast.error(error.message),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0 || trimmedTitle.length > 200) {
      toast.error("Give the document a title of up to 200 characters.");
      return;
    }
    if (body.length > 20000) {
      toast.error("The text is too long (20,000 characters at most).");
      return;
    }
    add.mutate({ title: trimmedTitle, body: body.trim() });
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border bg-card p-4">
        <div className="space-y-1.5">
          <Label htmlFor="doc-title">Title</Label>
          <Input
            id="doc-title"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="doc-body">Text</Label>
          <Textarea id="doc-body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
        </div>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending ? "Saving…" : "Add document"}
        </Button>
      </form>

      <ListState
        isPending={documents.isPending}
        error={documents.error}
        isEmpty={documents.data?.length === 0}
        emptyText="No documents yet."
      >
        <ul className="space-y-3">
          {documents.data?.map((doc) => (
            <li key={doc.id} className="rounded-lg border bg-card p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-medium text-foreground">{doc.title}</h3>
                  <p className="text-xs text-muted-foreground">{formatDate(doc.created_at)}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${doc.title}`}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(doc.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
              {doc.body && (
                <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{doc.body}</p>
              )}
            </li>
          ))}
        </ul>
      </ListState>
    </div>
  );
}
