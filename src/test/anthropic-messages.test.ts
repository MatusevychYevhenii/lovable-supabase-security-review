// @vitest-environment node
import { describe, expect, it } from "vitest";

import { runToolLoop, type ToolOutcome } from "@/lib/anthropic-messages";

type Sent = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

/** A stand-in for the network: answers each request with the next queued reply and records it. */
function fakeApi(replies: Array<{ status: number; body: unknown } | Error>) {
  const sent: Sent[] = [];
  const fetchFn: typeof fetch = async (input, init) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, name) => (headers[name] = value));
    sent.push({
      url: String(input),
      headers,
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    const reply = replies[sent.length - 1];
    if (!reply) throw new Error("fakeApi: more requests than queued replies");
    if (reply instanceof Error) throw reply;
    const text = typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body);
    return new Response(text, { status: reply.status });
  };
  return { fetchFn, sent };
}

const textReply = (text: string) => ({
  status: 200,
  body: { stop_reason: "end_turn", content: [{ type: "text", text }] },
});
const toolCall = (id: string, input: unknown, name = "draft_email") => ({
  status: 200,
  body: {
    stop_reason: "tool_use",
    content: [
      { type: "text", text: "Drafting." },
      { type: "tool_use", id, name, input },
    ],
  },
});

const tool = {
  name: "draft_email",
  description: "Save a draft.",
  input_schema: {
    type: "object",
    properties: { to: { type: "string" } },
    required: ["to"],
    additionalProperties: false,
  },
};

function run(
  fetchFn: typeof fetch,
  onToolCall: (input: unknown) => Promise<ToolOutcome> = async () => ({
    output: "Saved.",
    ok: true,
  }),
  maxSteps = 5,
) {
  return runToolLoop({
    apiKey: "test-key-not-real",
    model: "claude-haiku-5-5",
    maxTokens: 1024,
    system: "You help with invoices.",
    messages: [{ role: "user", content: "Which invoices are overdue?" }],
    tool,
    onToolCall,
    maxSteps,
    fetchFn,
  });
}

describe("the request to the model", () => {
  it("goes to the Messages API with the key in a header and nowhere else", async () => {
    const { fetchFn, sent } = fakeApi([textReply("Two are overdue.")]);
    await run(fetchFn);
    expect(sent[0]?.url).toBe("https://api.anthropic.com/v1/messages");
    expect(sent[0]?.headers["x-api-key"]).toBe("test-key-not-real");
    expect(sent[0]?.headers["anthropic-version"]).toBe("2026-10-21");
    expect(sent[0]?.headers["content-type"]).toBe("application/json");
    expect(JSON.stringify(sent[0]?.body)).not.toContain("test-key-not-real");
  });

  it("carries the instructions, the conversation, the strict tool, and thinking switched off", async () => {
    const { fetchFn, sent } = fakeApi([textReply("Two are overdue.")]);
    await run(fetchFn);
    expect(sent[0]?.body).toEqual({
      model: "claude-haiku-5-5",
      max_tokens: 1024,
      thinking: { type: "disabled" },
      system: "You help with invoices.",
      messages: [{ role: "user", content: "Which invoices are overdue?" }],
      tools: [{ ...tool, strict: true }],
    });
  });
});

describe("a plain answer", () => {
  it("returns the model's text", async () => {
    const { fetchFn } = fakeApi([textReply("Two are overdue.")]);
    expect(await run(fetchFn)).toEqual({ kind: "reply", text: "Two are overdue." });
  });

  it("joins several text blocks in order", async () => {
    const { fetchFn } = fakeApi([
      {
        status: 200,
        body: {
          stop_reason: "end_turn",
          content: [
            { type: "text", text: "Two are overdue. " },
            { type: "text", text: "Both are from May." },
          ],
        },
      },
    ]);
    expect(await run(fetchFn)).toEqual({
      kind: "reply",
      text: "Two are overdue. Both are from May.",
    });
  });

  it("reports a refusal as a refusal, not as an empty answer", async () => {
    const { fetchFn } = fakeApi([{ status: 200, body: { stop_reason: "refusal", content: [] } }]);
    expect(await run(fetchFn)).toEqual({ kind: "refusal" });
  });
});

describe("a tool call", () => {
  it("hands the model's arguments to the handler", async () => {
    const { fetchFn } = fakeApi([toolCall("toolu_1", { to: "a@b.example" }), textReply("Done.")]);
    const seen: unknown[] = [];
    await run(fetchFn, async (input) => {
      seen.push(input);
      return { output: "Saved.", ok: true };
    });
    expect(seen).toEqual([{ to: "a@b.example" }]);
  });

  it("sends the model's own blocks back unchanged, followed by the tool's result", async () => {
    const { fetchFn, sent } = fakeApi([
      toolCall("toolu_1", { to: "a@b.example" }),
      textReply("Done."),
    ]);
    const result = await run(fetchFn);
    expect(result).toEqual({ kind: "reply", text: "Done." });
    expect(sent[1]?.body["messages"]).toEqual([
      { role: "user", content: "Which invoices are overdue?" },
      {
        role: "assistant",
        content: [
          { type: "text", text: "Drafting." },
          { type: "tool_use", id: "toolu_1", name: "draft_email", input: { to: "a@b.example" } },
        ],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: "toolu_1", content: "Saved.", is_error: false },
        ],
      },
    ]);
  });

  it("tells the model when the handler did not accept the call", async () => {
    const { fetchFn, sent } = fakeApi([toolCall("toolu_1", { to: "nobody" }), textReply("Sorry.")]);
    await run(fetchFn, async () => ({ output: "Not saved.", ok: false }));
    const messages = sent[1]?.body["messages"] as Array<{ content: unknown }>;
    expect(messages[2]?.content).toEqual([
      { type: "tool_result", tool_use_id: "toolu_1", content: "Not saved.", is_error: true },
    ]);
  });

  it("does not run the handler for a tool the app never offered", async () => {
    const { fetchFn, sent } = fakeApi([
      toolCall("toolu_1", { to: "a@b.example" }, "send_email"),
      textReply("Sorry."),
    ]);
    let calls = 0;
    await run(fetchFn, async () => {
      calls += 1;
      return { output: "Saved.", ok: true };
    });
    expect(calls).toBe(0);
    const messages = sent[1]?.body["messages"] as Array<{ content: unknown }>;
    expect(messages[2]?.content).toEqual([
      { type: "tool_result", tool_use_id: "toolu_1", content: "Unknown tool.", is_error: true },
    ]);
  });

  it("does not run a call that was cut off by the length limit", async () => {
    const { fetchFn } = fakeApi([
      {
        status: 200,
        body: {
          stop_reason: "max_tokens",
          content: [
            { type: "text", text: "Drafting" },
            { type: "tool_use", id: "toolu_1", name: "draft_email", input: {} },
          ],
        },
      },
    ]);
    let calls = 0;
    const result = await run(fetchFn, async () => {
      calls += 1;
      return { output: "Saved.", ok: true };
    });
    expect(calls).toBe(0);
    expect(result).toEqual({ kind: "reply", text: "Drafting" });
  });

  it("stops after the allowed number of steps", async () => {
    const { fetchFn, sent } = fakeApi([
      toolCall("toolu_1", { to: "a@b.example" }),
      toolCall("toolu_2", { to: "a@b.example" }),
      toolCall("toolu_3", { to: "a@b.example" }),
    ]);
    expect(await run(fetchFn, undefined, 2)).toEqual({ kind: "step_limit" });
    expect(sent.length).toBe(2);
  });
});

describe("when the API does not answer normally", () => {
  it("reports a rate limit as busy and does not ask again", async () => {
    const { fetchFn, sent } = fakeApi([
      { status: 429, body: { type: "error", error: { type: "rate_limit_error", message: "x" } } },
    ]);
    expect(await run(fetchFn)).toEqual({
      kind: "error",
      status: 429,
      errorType: "rate_limit_error",
      busy: true,
    });
    expect(sent.length).toBe(1);
  });

  it("asks once more after a server error and uses the second answer", async () => {
    const { fetchFn, sent } = fakeApi([
      { status: 529, body: { type: "error", error: { type: "overloaded_error", message: "x" } } },
      textReply("Two are overdue."),
    ]);
    expect(await run(fetchFn)).toEqual({ kind: "reply", text: "Two are overdue." });
    expect(sent.length).toBe(2);
  });

  it("gives up after the second server error", async () => {
    const { fetchFn, sent } = fakeApi([
      { status: 500, body: { type: "error", error: { type: "api_error", message: "x" } } },
      { status: 500, body: { type: "error", error: { type: "api_error", message: "x" } } },
    ]);
    expect(await run(fetchFn)).toEqual({
      kind: "error",
      status: 500,
      errorType: "api_error",
      busy: false,
    });
    expect(sent.length).toBe(2);
  });

  it("does not ask again when the request itself was rejected", async () => {
    const { fetchFn, sent } = fakeApi([
      {
        status: 401,
        body: { type: "error", error: { type: "authentication_error", message: "bad key" } },
      },
    ]);
    expect(await run(fetchFn)).toEqual({
      kind: "error",
      status: 401,
      errorType: "authentication_error",
      busy: false,
    });
    expect(sent.length).toBe(1);
  });

  it("asks once more when the connection fails, then reports an error without a status", async () => {
    const { fetchFn, sent } = fakeApi([new Error("socket closed"), new Error("socket closed")]);
    expect(await run(fetchFn)).toEqual({
      kind: "error",
      status: null,
      errorType: null,
      busy: false,
    });
    expect(sent.length).toBe(2);
  });

  it("treats an answer that is not a message as an error instead of crashing", async () => {
    const { fetchFn } = fakeApi([{ status: 200, body: "<html>gateway</html>" }]);
    expect(await run(fetchFn)).toEqual({
      kind: "error",
      status: 200,
      errorType: null,
      busy: false,
    });
  });

  it("treats a message without a content list as an error", async () => {
    const { fetchFn } = fakeApi([{ status: 200, body: { stop_reason: "end_turn" } }]);
    expect(await run(fetchFn)).toEqual({
      kind: "error",
      status: 200,
      errorType: null,
      busy: false,
    });
  });

  it("reports a failure in the middle of a tool loop as an error", async () => {
    const { fetchFn } = fakeApi([
      toolCall("toolu_1", { to: "a@b.example" }),
      { status: 400, body: { type: "error", error: { type: "invalid_request_error" } } },
    ]);
    expect(await run(fetchFn)).toEqual({
      kind: "error",
      status: 400,
      errorType: "invalid_request_error",
      busy: false,
    });
  });
});
