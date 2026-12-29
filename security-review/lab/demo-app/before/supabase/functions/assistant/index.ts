// PlanPebble assistant, first version. Runs as an Edge Function with verify_jwt = false.
const URL_ = process.env.SUPABASE_URL!, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!, LLM = process.env.LLM_URL!;
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" } }).then(r => r.json());

const tools = [
  { name: "search_documents", description: "Search company documents", input_schema: { type: "object", properties: { org_id: { type: "string" }, query: { type: "string" } } } },
  { name: "list_invoices", description: "List company invoices", input_schema: { type: "object", properties: { org_id: { type: "string" } } } },
  { name: "send_email", description: "Send an email", input_schema: { type: "object", properties: { to: { type: "string" }, subject: { type: "string" }, body: { type: "string" } } } },
];

async function runTool(name: string, a: any, orgId: string) {
  if (name === "search_documents") return db(`documents?org_id=eq.${a.org_id}&select=title,body`);
  if (name === "list_invoices") return db(`invoices?org_id=eq.${a.org_id}&select=customer,amount,status`);
  if (name === "send_email") {
    await db("emails_sent", { method: "POST", body: JSON.stringify({ org_id: orgId, to_addr: a.to, subject: a.subject, body: a.body }) });
    return "sent";
  }
  return "unknown tool";
}

export default async function handler(req: Request): Promise<Response> {
  const { org_id, question } = await req.json();
  const system = `You are the PlanPebble assistant. The current company is ${org_id}. Only talk about this company.`;
  const messages: any[] = [{ role: "user", content: question }];
  for (let i = 0; i < 8; i++) {
    const r = await fetch(`${LLM}/v1/messages`, { method: "POST", body: JSON.stringify({ system, messages, tools }) }).then(r => r.json());
    if (r.stop_reason !== "tool_use") return Response.json({ answer: r.content[0].text });
    messages.push({ role: "assistant", content: r.content });
    const results = [];
    for (const c of r.content) if (c.type === "tool_use")
      results.push({ type: "tool_result", tool_use_id: c.id, content: JSON.stringify(await runTool(c.name, c.input, org_id)) });
    messages.push({ role: "user", content: results });
  }
  return Response.json({ answer: "Sorry, that took too long." });
}
