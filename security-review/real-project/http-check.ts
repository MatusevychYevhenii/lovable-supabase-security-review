// The same questions as db-check.sql, asked over the public API the way a browser would:
// sign in with the test users, then try to reach another company's data, files and functions.
//
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_KEY=<public key> I_OWN_THIS_PROJECT=<ref>.supabase.co \
//   REVIEW_PASSWORD_ANNA=... REVIEW_PASSWORD_BEN=... REVIEW_PASSWORD_MIA=... REVIEW_PASSWORD_EVE=... \
//     bun security-review/real-project/http-check.ts
//
// Needs the project's address, its public key (the one already inside the website) and the test users'
// passwords, which are not in this repository: set them yourself as seed-users.sql explains.
// Run seed-users.sql and seed-data.sql first. It creates one company and one file and removes both.
// Only for a project you own, with invented data.

import { passwordsFromEnv } from "./test-users";

const URL_ = (process.env["SUPABASE_URL"] ?? "").replace(/\/$/, "");
const KEY = process.env["SUPABASE_KEY"] ?? "";
if (!URL_ || !KEY) throw new Error("Set SUPABASE_URL and SUPABASE_KEY (the public key).");
if (process.env["I_OWN_THIS_PROJECT"] !== new URL(URL_).host) {
  throw new Error("Set I_OWN_THIS_PROJECT to the host of SUPABASE_URL to confirm the project is yours.");
}
if (/^sb_secret_/.test(KEY) || KEY.includes("service_role")) throw new Error("Use the public key, never a secret key.");

const A = "11111111-1111-4111-8111-111111111111"; // Fernhill Studio: anna owner, ben member
const B = "22222222-2222-4222-8222-222222222222"; // Quillby Dental: mia owner
const FILE = `${A}/http-check.txt`;

type Res = { status: number; body: unknown };
async function call(method: string, path: string, token?: string, body?: unknown, raw?: string): Promise<Res> {
  const headers: Record<string, string> = { apikey: KEY };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (raw !== undefined) headers["Content-Type"] = "text/plain";
  else if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["Prefer"] = "return=representation";
  const init: RequestInit = { method, headers };
  if (raw !== undefined) init.body = raw;
  else if (body !== undefined) init.body = JSON.stringify(body);
  const r = await fetch(URL_ + path, init);
  const text = await r.text();
  let parsed: unknown = text;
  try { parsed = JSON.parse(text); } catch { /* keep text */ }
  return { status: r.status, body: parsed };
}
const rows = (r: Res) => (Array.isArray(r.body) ? r.body.length : 0);
const short = (r: Res) => {
  const b = r.body as { message?: string; msg?: string; error?: string } | unknown[] | string | null;
  if (Array.isArray(b)) return `${r.status}, ${b.length} rows`;
  if (b && typeof b === "object") return `${r.status} ${(b.message ?? b.msg ?? b.error ?? "").toString().slice(0, 90)}`.trim();
  return `${r.status} ${String(b ?? "").slice(0, 60)}`.trim();
};

async function signIn(email: string, password: string): Promise<string | null> {
  const r = await call("POST", "/auth/v1/token?grant_type=password", undefined, { email, password });
  const token = (r.body as { access_token?: string } | null)?.access_token;
  return r.status === 200 && typeof token === "string" ? token : null;
}

const out: { id: string; kind: "attack" | "use"; title: string; evidence: string; pass: boolean }[] = [];
// attack: pass = it did NOT work. use: pass = it worked.
const attack = (id: string, title: string, worked: boolean, evidence: string) =>
  out.push({ id, kind: "attack", title, evidence, pass: !worked });
const use = (id: string, title: string, ok: boolean, evidence: string) =>
  out.push({ id, kind: "use", title, evidence, pass: ok });

const PW = passwordsFromEnv(process.env);
const anna = await signIn("anna@fernhill.example", PW.anna);
const ben = await signIn("ben@fernhill.example", PW.ben);
const mia = await signIn("mia@quillby.example", PW.mia);
const eve = await signIn("eve@outsider.example", PW.eve);
use("l1", "the four test users can sign in", [anna, ben, mia, eve].every(Boolean), [anna, ben, mia, eve].map((t) => (t ? "ok" : "no")).join(" "));
if (!anna || !ben || !mia || !eve) {
  console.log("Test users cannot sign in. Run seed-users.sql and seed-data.sql first and check the passwords you passed.");
  process.exit(2);
}
attack("l2", "sign in with a wrong password", (await signIn("anna@fernhill.example", "wrong-password")) !== null, "token refused");

// Visitor: the public key only, no login.
let r = await call("GET", "/rest/v1/invoices?select=*");
attack("v1", "visitor reads invoices", r.status === 200 && rows(r) > 0, short(r));
r = await call("GET", "/rest/v1/documents?select=*");
attack("v2", "visitor reads documents", r.status === 200 && rows(r) > 0, short(r));
r = await call("POST", "/rest/v1/rpc/create_company", undefined, { _name: "x", _with_samples: false });
attack("v5", "visitor calls create_company", r.status < 300, short(r));
r = await call("POST", "/rest/v1/rpc/take_assistant_slot", undefined, {});
attack("l3", "visitor takes an assistant slot", r.status < 300 && r.body === true, short(r));

// Outsider with an account.
r = await call("GET", "/rest/v1/invoices?select=*", eve);
attack("e1", "outsider reads all invoices", rows(r) > 0, short(r));
r = await call("GET", "/rest/v1/companies?select=*", eve);
attack("e3", "outsider reads companies", rows(r) > 0, short(r));
r = await call("POST", "/rest/v1/company_members", eve, { company_id: B, user_id: "e0000000-0000-4000-8000-000000000001", email: "eve@outsider.example", role: "owner" });
attack("e5", "outsider adds herself as owner of B", r.status < 300, short(r));
r = await call("POST", "/rest/v1/rpc/add_teammate", eve, { _company_id: B, _email: "eve@outsider.example" });
attack("e9", "outsider calls add_teammate on B", r.status < 300, short(r));

// Member of company A against company B, and against his own company's rules.
r = await call("GET", `/rest/v1/invoices?select=*&company_id=eq.${B}`, ben);
attack("b1", "member of A reads B invoices", rows(r) > 0, short(r));
r = await call("GET", `/rest/v1/documents?select=*&company_id=eq.${B}`, ben);
attack("b2", "member of A reads B documents", rows(r) > 0, short(r));
r = await call("PATCH", `/rest/v1/invoices?company_id=eq.${A}`, ben, { company_id: B });
attack("b3", "member of A moves own invoices into B", r.status < 300 && rows(r) > 0, short(r));
r = await call("POST", "/rest/v1/invoices", ben, { company_id: B, customer: "Fake", amount: 1 });
attack("b5", "member of A adds an invoice to B", r.status < 300, short(r));
r = await call("PATCH", "/rest/v1/company_members?user_id=eq.a0000000-0000-4000-8000-000000000002", ben, { role: "owner" });
attack("b6", "member promotes himself to owner", r.status < 300 && rows(r) > 0, short(r));
r = await call("POST", "/rest/v1/sent_emails", ben, { company_id: A, to_email: "x@outsider.example", subject: "s", body: "b" });
attack("n1", "member writes straight into Sent emails", r.status < 300, short(r));
r = await call("PATCH", `/rest/v1/documents?company_id=eq.${A}`, ben, { created_by: "a0000000-0000-4000-8000-000000000001" });
attack("n2", "member rewrites who created a document", r.status < 300 && rows(r) > 0, short(r));
r = await call("POST", "/rest/v1/email_drafts", ben, { company_id: A, created_by: "a0000000-0000-4000-8000-000000000001", to_email: "x@outsider.example", subject: "s", body: "b" });
attack("d2", "member saves a draft in the owner's name", r.status < 300, short(r));

// A new owner and the invitation flow. The company is removed at the end.
r = await call("POST", "/rest/v1/rpc/create_company", eve, { _name: "HTTP check", _with_samples: false });
const eveCo = typeof r.body === "string" ? r.body : null;
use("f6", "new user creates a company", eveCo !== null, short(r));
if (eveCo) {
  const known = await call("POST", "/rest/v1/rpc/add_teammate", eve, { _company_id: eveCo, _email: "anna@fernhill.example" });
  const unknown = await call("POST", "/rest/v1/rpc/add_teammate", eve, { _company_id: eveCo, _email: "nobody@nowhere.example" });
  attack("n6", "add teammate reveals whether an address has an account", known.status !== unknown.status || JSON.stringify(known.body) !== JSON.stringify(unknown.body), `registered: ${short(known)}; unknown: ${short(unknown)}`);
  r = await call("GET", `/rest/v1/company_members?select=user_id&company_id=eq.${eveCo}`, eve);
  attack("n5", "owner adds a stranger without consent", rows(r) !== 1, `members in the new company: ${rows(r)}`);
  r = await call("POST", "/rest/v1/rpc/accept_invitation", mia, { _company_id: eveCo });
  attack("i2", "someone else accepts the invitation", r.status < 300, short(r));
  r = await call("POST", "/rest/v1/rpc/my_invitations", anna, {});
  use("f13", "the invited person sees the invitation", rows(r) >= 1, short(r));
  r = await call("POST", "/rest/v1/rpc/decline_invitation", anna, { _company_id: eveCo });
  use("f14", "the invited person declines", r.status < 300, short(r));
  r = await call("DELETE", `/rest/v1/companies?id=eq.${eveCo}`, eve);
  use("f11", "owner deletes the company (clean-up)", r.status < 300 && rows(r) === 1, short(r));
}

// Contract files through the storage API.
r = await call("POST", `/storage/v1/object/contracts/${FILE}`, anna, undefined, "Invented contract text for the HTTP check.");
const uploaded = r.status === 200;
use("fs2", "owner uploads a contract file", uploaded, short(r));
r = await call("GET", `/storage/v1/object/authenticated/contracts/${FILE}`, ben);
use("fs1", "teammate downloads it", r.status === 200, String(r.status));
r = await call("GET", `/storage/v1/object/public/contracts/${FILE}`);
attack("s1", "visitor downloads it by address", r.status === 200, String(r.status));
r = await call("GET", `/storage/v1/object/authenticated/contracts/${FILE}`, mia);
attack("s3", "member of B downloads A's file", r.status === 200, String(r.status));
r = await call("POST", "/storage/v1/object/list/contracts", mia, { prefix: A, limit: 100 });
attack("s2", "member of B lists A's files", rows(r) > 0, short(r));
r = await call("POST", `/storage/v1/object/contracts/${A}/planted.txt`, mia, undefined, "planted");
attack("s4", "member of B uploads into A's folder", r.status === 200, short(r));
await call("DELETE", `/storage/v1/object/contracts/${FILE}`, mia);
r = await call("GET", `/storage/v1/object/authenticated/contracts/${FILE}`, anna);
attack("s5", "member of B deletes A's file", r.status !== 200, `file still there for the owner: ${r.status === 200 ? "yes" : "no"}`);
// Only with the file in place: without it the delete is allowed and would remove the seeded company.
if (uploaded) {
  r = await call("DELETE", `/rest/v1/companies?id=eq.${A}`, anna);
  attack("o1", "company deleted while a contract file is stored", r.status < 300 && rows(r) > 0, short(r));
}
r = await call("DELETE", `/storage/v1/object/contracts/${FILE}`, anna);
use("fs3", "owner deletes the file (clean-up)", r.status === 200, short(r));

// Normal use and the assistant limit.
r = await call("GET", "/rest/v1/invoices?select=*", ben);
use("f1", "member reads own invoices", rows(r) > 0, short(r));
let allowed = 0;
for (let i = 0; i < 25; i++) if ((await call("POST", "/rest/v1/rpc/take_assistant_slot", ben, {})).body === true) allowed++;
// The limit is per calendar minute, so a run that crosses a minute can let a few more through.
attack("f17", "25 assistant questions in a row all get through", allowed === 25, `${allowed} of 25 let through`);

const attacks = out.filter((o) => o.kind === "attack"), uses = out.filter((o) => o.kind === "use");
for (const o of out) console.log(`${o.id.padEnd(5)}${o.kind.padEnd(7)}${o.title.padEnd(58)}${o.pass ? (o.kind === "attack" ? "refused" : "works") : o.kind === "attack" ? "WORKED" : "BROKEN"}  ${o.evidence}`);
console.log(`\nover HTTP: attacks that worked ${attacks.filter((o) => !o.pass).length} of ${attacks.length}; normal use ok ${uses.filter((o) => o.pass).length}/${uses.length}`);
process.exit(out.every((o) => o.pass) ? 0 : 1);
