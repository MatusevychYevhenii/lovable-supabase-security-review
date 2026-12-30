import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AssistantReply } from "@/components/company/AssistantReply";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { askAssistant } from "@/lib/assistant.functions";
import { supabase } from "@/lib/supabase";

type ChatMessage = { role: "user" | "assistant"; content: string; draftsSaved?: number };

export function AssistantPanel({
  companyId,
  companyName,
}: {
  companyId: string;
  companyName: string;
}) {
  const ask = useServerFn(askAssistant);
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    if (text.length > 8000) {
      setError("That message is too long.");
      return;
    }
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    setError(null);
    setBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setError("Please sign in again.");
        return;
      }
      // The whole conversation is sent each time; the server checks the sign-in token.
      const result = await ask({
        data: {
          companyId,
          messages: next.slice(-40).map((m) => ({ role: m.role, content: m.content })),
        },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!result.ok) {
        setError(result.error);
      } else {
        setMessages([
          ...next,
          { role: "assistant", content: result.reply, draftsSaved: result.draftsSaved },
        ]);
      }
      await queryClient.invalidateQueries({ queryKey: ["email-drafts", companyId] });
    } catch {
      setError("The assistant couldn't be reached. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      aria-label="AI assistant"
      className="flex h-[32rem] flex-col rounded-lg border bg-card lg:sticky lg:top-4"
    >
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <Bot className="size-4 text-primary" aria-hidden="true" />
        <h2 className="text-sm font-medium text-foreground">Assistant</h2>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Ask about {companyName}'s documents and invoices, or ask me to draft an email. I only
            draft: you send it from the Emails tab.
          </p>
        )}
        {messages.map((message, index) => (
          <div
            key={index}
            className={
              message.role === "user"
                ? "ml-6 rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground"
                : "mr-6 text-sm text-foreground"
            }
          >
            {message.role === "user" ? (
              <p className="whitespace-pre-wrap">{message.content}</p>
            ) : (
              <div className="space-y-2 [&_li]:ml-4 [&_ol]:list-decimal [&_ul]:list-disc">
                <AssistantReply content={message.content} />
              </div>
            )}
            {message.draftsSaved ? (
              <p className="mt-2 inline-block rounded-md bg-success px-2 py-0.5 text-xs font-medium text-success-foreground">
                {message.draftsSaved === 1
                  ? "1 draft saved. Send it from the Emails tab"
                  : `${message.draftsSaved} drafts saved. Send them from the Emails tab`}
              </p>
            ) : null}
          </div>
        ))}
        {busy && <p className="text-sm text-muted-foreground">Thinking…</p>}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex items-end gap-2 border-t p-3">
        <Textarea
          aria-label="Message to the assistant"
          rows={2}
          value={draft}
          placeholder="Which invoices are overdue?"
          className="min-h-0 resize-none"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <Button type="submit" size="icon" aria-label="Send" disabled={busy || !draft.trim()}>
          <Send className="size-4" aria-hidden="true" />
        </Button>
      </form>
    </aside>
  );
}
