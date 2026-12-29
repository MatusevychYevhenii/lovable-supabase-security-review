// A small client for the Anthropic Messages API: one tool, a manual tool loop, plain fetch.
// It has no dependencies on purpose, so the assistant adds no packages to the app.
// The key is passed in by the caller, sent in one header, and never logged or returned.

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2026-10-21";
const REQUEST_TIMEOUT_MS = 60_000;
const RETRY_DELAY_MS = 300;

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type ToolDefinition = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
};
export type ToolOutcome = { output: string; ok: boolean };

export type LoopResult =
  | { kind: "reply"; text: string }
  | { kind: "refusal" }
  | { kind: "step_limit" }
  // status is null when no answer came at all. errorType is the API's own error category, such as
  // "rate_limit_error"; the error message is never kept, because it can repeat parts of the request.
  | { kind: "error"; status: number | null; errorType: string | null; busy: boolean };

type ContentBlock = Record<string, unknown>;
type WireMessage = { role: "user" | "assistant"; content: string | ContentBlock[] };
type CallResult =
  | { ok: true; stopReason: string | null; content: ContentBlock[] }
  | { ok: false; status: number | null; errorType: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function callOnce(
  fetchFn: typeof fetch,
  apiKey: string,
  body: Record<string, unknown>,
): Promise<CallResult> {
  let response: Response;
  try {
    response = await fetchFn(MESSAGES_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": API_VERSION,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, status: null, errorType: null };
  }

  const parsed = await readJson(response);
  if (!response.ok) {
    const error = isRecord(parsed) ? parsed["error"] : null;
    const errorType = isRecord(error) && typeof error["type"] === "string" ? error["type"] : null;
    return { ok: false, status: response.status, errorType };
  }
  if (!isRecord(parsed) || !Array.isArray(parsed["content"])) {
    return { ok: false, status: response.status, errorType: null };
  }
  const stopReason = typeof parsed["stop_reason"] === "string" ? parsed["stop_reason"] : null;
  return { ok: true, stopReason, content: parsed["content"].filter(isRecord) };
}

/** One request, asked a second time only when the API or the connection failed, never on a 4xx. */
async function call(
  fetchFn: typeof fetch,
  apiKey: string,
  body: Record<string, unknown>,
): Promise<CallResult> {
  const first = await callOnce(fetchFn, apiKey, body);
  const retryable = !first.ok && (first.status === null || first.status >= 500);
  if (!retryable) return first;
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return callOnce(fetchFn, apiKey, body);
}

/**
 * Asks the model and lets it call the one tool, up to maxSteps requests.
 * A tool call runs only when the model stopped in order to call it, so a call cut off by the
 * length limit is never run. Calls to any other tool name are answered with an error.
 */
export async function runToolLoop(options: {
  apiKey: string;
  model: string;
  maxTokens: number;
  system: string;
  messages: readonly ChatMessage[];
  tool: ToolDefinition;
  onToolCall: (input: unknown) => Promise<ToolOutcome>;
  maxSteps: number;
  fetchFn?: typeof fetch;
}): Promise<LoopResult> {
  const fetchFn = options.fetchFn ?? fetch;
  const history: WireMessage[] = options.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  for (let step = 0; step < options.maxSteps; step++) {
    const result = await call(fetchFn, options.apiKey, {
      model: options.model,
      max_tokens: options.maxTokens,
      thinking: { type: "disabled" },
      system: options.system,
      messages: history,
      tools: [{ ...options.tool, strict: true }],
    });
    if (!result.ok) {
      return {
        kind: "error",
        status: result.status,
        errorType: result.errorType,
        busy: result.status === 429,
      };
    }
    if (result.stopReason === "refusal") return { kind: "refusal" };
    if (result.stopReason !== "tool_use") {
      const text = result.content
        .map((block) =>
          block["type"] === "text" && typeof block["text"] === "string" ? block["text"] : "",
        )
        .join("");
      return { kind: "reply", text };
    }

    history.push({ role: "assistant", content: result.content });
    const toolResults: ContentBlock[] = [];
    for (const block of result.content) {
      if (block["type"] !== "tool_use") continue;
      const outcome =
        block["name"] === options.tool.name
          ? await options.onToolCall(block["input"])
          : { output: "Unknown tool.", ok: false };
      toolResults.push({
        type: "tool_result",
        tool_use_id: block["id"],
        content: outcome.output,
        is_error: !outcome.ok,
      });
    }
    history.push({ role: "user", content: toolResults });
  }
  return { kind: "step_limit" };
}
