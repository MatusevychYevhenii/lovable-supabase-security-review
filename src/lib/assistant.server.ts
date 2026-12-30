import Anthropic from "@anthropic-ai/sdk";
import { GatewayError, streamResponse, type ResponsesInputItem } from "@lovable.dev/ai-gateway";
import { createClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";

import { buildAssistantInstructions } from "./assistant-context";
import type { Database } from "./database.types";
import { GUEST_ASSISTANT, trimMessagesForGuest } from "./guest-limits";
import { resolveSupabaseConfig } from "./supabase-config";

export type AssistantMessage = { role: "user" | "assistant"; content: string };
export type AssistantResult =
  { ok: true; reply: string; draftsSaved: number } | { ok: false; error: string };

const emailArgs = z.object({
  to: z.string().trim().email().max(320),
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(10000),
});
export type EmailDraft = z.infer<typeof emailArgs>;

const MAX_STEPS = 5;

const DRAFT_TOOL_DESCRIPTION =
  "Save a draft email for the user to review. Nothing is sent: the user presses Send. Use only when the user asks to email someone.";

type SaveDraft = (email: EmailDraft) => Promise<boolean>;

/** Checks the model's arguments and stores the draft. Shared by both model providers. */
async function handleDraftCall(
  raw: unknown,
  saveDraft: SaveDraft,
): Promise<{ output: string; saved: boolean }> {
  const parsed = emailArgs.safeParse(raw);
  if (!parsed.success) {
    return {
      output: "Not saved: the recipient must be a valid email address, with a subject and body.",
      saved: false,
    };
  }
  if (await saveDraft(parsed.data)) {
    return {
      output: "Saved as a draft. It is not sent. The user sends it from the Emails tab.",
      saved: true,
    };
  }
  return { output: "Not saved: the draft could not be stored.", saved: false };
}

// Used when ANTHROPIC_API_KEY is set in the server's environment. The key is read there only:
// it is never sent to the browser, logged or stored in this repository.
const ANTHROPIC_MODEL = "claude-haiku-5-5";
const ANTHROPIC_MAX_OUTPUT_TOKENS = 1024;

const ANTHROPIC_DRAFT_TOOL: Anthropic.Tool = {
  name: "draft_email",
  description: DRAFT_TOOL_DESCRIPTION,
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      to: { type: "string", description: "Recipient email address" },
      subject: { type: "string" },
      body: { type: "string", description: "Plain text email body" },
    },
    required: ["to", "subject", "body"],
    additionalProperties: false,
  },
};

/** The same loop as runAssistantLoop, against the Anthropic API. */
export async function runAnthropicLoop(
  apiKey: string,
  instructions: string,
  messages: readonly AssistantMessage[],
  saveDraft: SaveDraft,
  maxSteps: number = MAX_STEPS,
): Promise<AssistantResult> {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 60_000 });
  const history: Anthropic.MessageParam[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  let draftsSaved = 0;

  try {
    for (let step = 0; step < maxSteps; step++) {
      const response = await client.messages.create({
        model: ANTHROPIC_MODEL,
        max_tokens: ANTHROPIC_MAX_OUTPUT_TOKENS,
        thinking: { type: "disabled" },
        system: instructions,
        messages: history,
        tools: [ANTHROPIC_DRAFT_TOOL],
      });
      if (response.stop_reason === "refusal") {
        return { ok: false, error: "The assistant declined to answer that." };
      }
      const text = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map((block) => block.text)
        .join("");
      if (response.stop_reason !== "tool_use") {
        return { ok: true, reply: text.trim() || "Done.", draftsSaved };
      }

      history.push({ role: "assistant", content: response.content });
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== "tool_use") continue;
        const result =
          block.name === "draft_email"
            ? await handleDraftCall(block.input, saveDraft)
            : { output: "Unknown tool.", saved: false };
        if (result.saved) draftsSaved += 1;
        results.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: result.output,
          is_error: !result.saved,
        });
      }
      history.push({ role: "user", content: results });
    }
    return {
      ok: true,
      reply:
        "I stopped after several steps. Check the drafts in the Emails tab to see what was saved.",
      draftsSaved,
    };
  } catch (error) {
    const saved = draftsSaved > 0 ? " Drafts saved so far are in the Emails tab." : "";
    if (error instanceof Anthropic.RateLimitError) {
      return { ok: false, error: `The assistant is busy. Please try again in a moment.${saved}` };
    }
    if (error instanceof Anthropic.APIError) {
      // Status only: the error text can echo parts of the request.
      console.error("assistant model error", error.status);
      return { ok: false, error: `The assistant couldn't answer. Please try again.${saved}` };
    }
    throw error;
  }
}

/**
 * Runs the model, letting it call draft_email; saveDraft stores each draft and reports success.
 * The model can only draft. A signed-in person sends, so a document that carries instructions
 * for the model cannot make anything go out.
 */
export async function runAssistantLoop(
  instructions: string,
  messages: readonly AssistantMessage[],
  saveDraft: SaveDraft,
  maxSteps: number = MAX_STEPS,
): Promise<AssistantResult> {
  const input: ResponsesInputItem[] = messages.map((m) => ({ role: m.role, content: m.content }));
  let draftsSaved = 0;

  try {
    for (let step = 0; step < maxSteps; step++) {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions,
        input,
        tools: [
          {
            type: "function",
            name: "draft_email",
            description: DRAFT_TOOL_DESCRIPTION,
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
        return { ok: true, reply: text.trim() || "Done.", draftsSaved };
      }

      for (const call of calls) {
        let output = "Unknown tool.";
        if (call.name === "draft_email") {
          let raw: unknown = null;
          try {
            raw = JSON.parse(call.arguments);
          } catch {
            raw = null;
          }
          const result = await handleDraftCall(raw, saveDraft);
          if (result.saved) draftsSaved += 1;
          output = result.output;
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
      reply:
        "I stopped after several steps. Check the drafts in the Emails tab to see what was saved.",
      draftsSaved,
    };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("assistant gateway error", error.code, error.httpStatus, error.ids);
      const saved = draftsSaved > 0 ? " Drafts saved so far are in the Emails tab." : "";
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

  const { url, key } = resolveSupabaseConfig({
    url: process.env["SUPABASE_URL"] ?? import.meta.env.VITE_SUPABASE_URL,
    publishableKey:
      process.env["SUPABASE_PUBLISHABLE_KEY"] ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
  });

  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return { ok: false, error: "Please sign in again." };
  const userId = userData.user.id;
  // A guest account is free to create, so each of its questions sends less to the model.
  // How many questions a guest gets is counted in the database (take_assistant_slot).
  const isGuest = userData.user.is_anonymous === true;
  const messages = isGuest ? trimMessagesForGuest(input.messages) : input.messages;
  const maxSteps = isGuest ? GUEST_ASSISTANT.maxSteps : MAX_STEPS;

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

  // Usage limit, counted in the database per person. Checked last, so only requests that would
  // reach the model use a slot. If the check itself fails, the model is not called.
  const slot = await supabase.rpc("take_assistant_slot");
  if (slot.error) {
    console.error("take_assistant_slot failed", slot.error.code);
    return { ok: false, error: "The assistant isn't available right now. Please try again." };
  }
  if (slot.data !== true) {
    return {
      ok: false,
      error: "The assistant's question limit is reached for now. Try again later.",
    };
  }

  const instructions = buildAssistantInstructions(company.name, documents.data, invoices.data);
  const saveDraft: SaveDraft = async (email) => {
    const { error } = await supabase.from("email_drafts").insert({
      company_id: company.id,
      to_email: email.to,
      subject: email.subject,
      body: email.body,
      created_by: userId,
    });
    if (error) console.error("email_drafts insert failed", error.code);
    return !error;
  };

  const anthropicKey = process.env["ANTHROPIC_API_KEY"];
  if (anthropicKey) {
    return runAnthropicLoop(anthropicKey, instructions, messages, saveDraft, maxSteps);
  }
  return runAssistantLoop(instructions, messages, saveDraft, maxSteps);
}
