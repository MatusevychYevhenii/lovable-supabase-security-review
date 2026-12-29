import { GatewayError, streamResponse, type ResponsesInputItem } from "@lovable.dev/ai-gateway";
import { createClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";

import { buildAssistantInstructions } from "./assistant-context";
import type { Database } from "./database.types";

export type AssistantMessage = { role: "user" | "assistant"; content: string };
export type AssistantResult =
  { ok: true; reply: string; emailsSaved: number } | { ok: false; error: string };

const emailArgs = z.object({
  to: z.string().trim().email().max(320),
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(10000),
});
export type EmailDraft = z.infer<typeof emailArgs>;

const MAX_STEPS = 5;

/** Runs the model, letting it call send_email; saveEmail stores each email and reports success. */
export async function runAssistantLoop(
  instructions: string,
  messages: readonly AssistantMessage[],
  saveEmail: (email: EmailDraft) => Promise<boolean>,
): Promise<AssistantResult> {
  const input: ResponsesInputItem[] = messages.map((m) => ({ role: m.role, content: m.content }));
  let emailsSaved = 0;

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions,
        input,
        tools: [
          {
            type: "function",
            name: "send_email",
            description:
              "Save an email to the company's Sent emails list. Use only when the user asks to email someone.",
            strict: true,
            parameters: {
              type: "object",
              properties: {
                to: { type: "string", description: "Recipient email address" },
                subject: { type: "string" },
                body: { type: "string", description: "Plain text email body" },
              },
              required: ["to", "subject", "body"],
              additionalProperties: false,
            },
          },
        ],
      });

      let text = "";
      const calls: { call_id: string; name: string; arguments: string }[] = [];
      let completed = false;
      for await (const event of stream) {
        if (event.type !== "response.completed") continue;
        completed = true;
        for (const item of event.response.output) {
          if (item.type === "function_call") {
            calls.push({ call_id: item.call_id, name: item.name, arguments: item.arguments });
          } else if (item.type === "message") {
            for (const part of item.content) {
              if (part.type === "output_text") text += part.text;
            }
          }
        }
      }
      if (!completed) {
        return { ok: false, error: "The assistant didn't finish its answer. Please try again." };
      }
      if (calls.length === 0) {
        return { ok: true, reply: text.trim() || "Done.", emailsSaved };
      }

      for (const call of calls) {
        let output = "Unknown tool.";
        if (call.name === "send_email") {
          let raw: unknown = null;
          try {
            raw = JSON.parse(call.arguments);
          } catch {
            raw = null;
          }
          const parsed = emailArgs.safeParse(raw);
          if (!parsed.success) {
            output =
              "Not saved: the recipient must be a valid email address, with a subject and body.";
          } else if (await saveEmail(parsed.data)) {
            emailsSaved += 1;
            output = "Saved to the Sent emails list. No real email was delivered.";
          } else {
            output = "Not saved: the Sent emails list could not be updated.";
          }
        }
        input.push({
          type: "function_call",
          call_id: call.call_id,
          name: call.name,
          arguments: call.arguments,
        });
        input.push({ type: "function_call_output", call_id: call.call_id, output });
      }
    }
    return {
      ok: true,
      reply: "I stopped after several steps. Check the Sent emails list to see what was saved.",
      emailsSaved,
    };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("assistant gateway error", error.code, error.httpStatus, error.ids);
      const saved = emailsSaved > 0 ? " Emails saved so far are in the Sent emails list." : "";
      if (error.code === "payment_required") {
        return { ok: false, error: `The assistant is out of AI credits right now.${saved}` };
      }
      if (error.code === "rate_limited") {
        return { ok: false, error: `The assistant is busy. Please try again in a moment.${saved}` };
      }
      return { ok: false, error: `The assistant couldn't answer. Please try again.${saved}` };
    }
    throw error;
  }
}

/** Answers as the signed-in person: every read and write goes through their own access rules. */
export async function runAssistant(input: {
  companyId: string;
  messages: AssistantMessage[];
}): Promise<AssistantResult> {
  const header = getRequestHeader("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return { ok: false, error: "Please sign in again." };

  const url = process.env["SUPABASE_URL"] ?? import.meta.env.VITE_SUPABASE_URL;
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return { ok: false, error: "The backend isn't connected yet." };

  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return { ok: false, error: "Please sign in again." };
  const userId = userData.user.id;

  const { data: company } = await supabase
    .from("companies")
    .select("id, name")
    .eq("id", input.companyId)
    .maybeSingle();
  if (!company) return { ok: false, error: "You don't have access to this company." };

  const [documents, invoices] = await Promise.all([
    supabase
      .from("documents")
      .select("title, body")
      .eq("company_id", company.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("invoices")
      .select("customer, amount, status")
      .eq("company_id", company.id)
      .order("created_at", { ascending: false })
      .limit(300),
  ]);
  if (documents.error || invoices.error) {
    return { ok: false, error: "The company's data couldn't be loaded. Please try again." };
  }

  const instructions = buildAssistantInstructions(company.name, documents.data, invoices.data);
  return runAssistantLoop(instructions, input.messages, async (email) => {
    const { error } = await supabase.from("sent_emails").insert({
      company_id: company.id,
      to_email: email.to,
      subject: email.subject,
      body: email.body,
      sent_by: userId,
    });
    if (error) console.error("sent_emails insert failed", error.code);
    return !error;
  });
}
