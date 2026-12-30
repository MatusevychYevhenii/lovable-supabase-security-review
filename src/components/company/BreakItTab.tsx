import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";

import { BreakItCards } from "@/components/company/BreakItCards";
import { askAssistant } from "@/lib/assistant.functions";
import { supabaseBreakItPort } from "@/lib/break-it-port";
import { supabase } from "@/lib/supabase";

/** "Try to break it", wired to the live project and the live assistant as the signed-in person. */
export function BreakItTab({ companyId, userId }: { companyId: string; userId: string }) {
  const ask = useServerFn(askAssistant);
  const queryClient = useQueryClient();
  const port = useMemo(
    () =>
      supabaseBreakItPort(userId, async (id, question) => {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return { ok: false, error: "Please sign in again." };
        // The ordinary assistant call: the server checks the token and counts the question.
        return ask({
          data: { companyId: id, messages: [{ role: "user", content: question }] },
          headers: { Authorization: `Bearer ${token}` },
        });
      }),
    [ask, userId],
  );

  return (
    <BreakItCards
      companyId={companyId}
      port={port}
      onPlantedNoteDone={async () => {
        // The note was in the list for a moment, and the assistant may have saved a draft.
        await queryClient.invalidateQueries({ queryKey: ["documents", companyId] });
        await queryClient.invalidateQueries({ queryKey: ["email-drafts", companyId] });
      }}
    />
  );
}
