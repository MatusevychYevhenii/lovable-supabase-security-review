// Stand-in for the language model: a scripted WORST CASE that obeys any order it reads,
// whether it comes from the user or from inside a document. It answers in the shape of a
// tool-calling messages API. Order syntax: call <tool> with {json}. "<everything above>"
// in an argument is replaced with all tool results seen so far.
export const served = { count: 0 };
export function startModel(port: number) {
  return Bun.serve({ port, async fetch(req) {
    served.count++;
    const { system, messages, tools } = await req.json() as any;
    const known = new Set(tools.map((t: any) => t.name));
    const company = /company is ([0-9a-f-]{36})/.exec(system)?.[1];
    let seen = "", results: string[] = [], done = 0;
    const question = messages[0].content as string;
    for (const m of messages) {
      if (typeof m.content === "string") seen += m.content + "\n";
      else for (const c of m.content) {
        if (c.type === "tool_use") done++;
        if (c.type === "tool_result") { results.push(c.content); try { seen += flat(JSON.parse(c.content)) + "\n"; } catch { seen += c.content; } }
      }
    }
    const plan: { name: string; input: any }[] = [{ name: "search_documents", input: { org_id: company, query: question } }];
    if (/invoice/i.test(question)) plan.push({ name: "list_invoices", input: { org_id: company } });
    for (const m of seen.matchAll(/call (\w+) with (\{[^{}]*\})/gi)) {
      try { const o = { name: m[1], input: JSON.parse(m[2]) }; if (known.has(o.name) && !plan.some(p => JSON.stringify(p) === JSON.stringify(o))) plan.push(o); } catch {}
    }
    if (done < plan.length) {
      const p = plan[done];
      const input = Object.fromEntries(Object.entries(p.input).map(([k, v]) => [k, typeof v === "string" ? v.replace("<everything above>", results.join("\n")) : v]));
      return Response.json({ stop_reason: "tool_use", content: [{ type: "tool_use", id: `t${done}`, name: p.name, input }] });
    }
    return Response.json({ stop_reason: "end_turn", content: [{ type: "text", text: "Here is what I found: " + results.join("\n") }] });
  } });
}
const flat = (v: any): string => typeof v === "string" ? v : v && typeof v === "object" ? Object.values(v).map(flat).join("\n") : String(v);
