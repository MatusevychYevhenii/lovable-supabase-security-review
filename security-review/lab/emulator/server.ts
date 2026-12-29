// Minimal local gateway with the URL shape of a Supabase project. It runs each request
// inside a transaction as the role named in the caller's signed token, the way Supabase's API does.
import { SQL } from "bun";
import { createHmac, timingSafeEqual } from "node:crypto";
import { startModel } from "./obedient-model.ts";

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");
export const sign = (claims: object, secret: string) => {
  const h = b64('{"alg":"HS256","typ":"JWT"}') + "." + b64(JSON.stringify(claims));
  return h + "." + createHmac("sha256", secret).update(h).digest("base64url");
};
const verify = (t: string, secret: string): any => {
  const [h, p, s] = t.split(".");
  if (!s) return null;
  const good = createHmac("sha256", secret).update(`${h}.${p}`).digest(), got = Buffer.from(s, "base64url");
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  const c = JSON.parse(Buffer.from(p, "base64url").toString());
  return c.exp && c.exp < Date.now() / 1000 ? null : c;
};
const id = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw { status: 400, message: "bad name" }; return `"${s}"`; };

export async function start(opts: { port: number; modelPort: number; db: string; appDir: string; jwtSecret: string }) {
  const { port, jwtSecret } = opts, base = `http://127.0.0.1:${port}`;
  const sql = new SQL({ host: "127.0.0.1", port: 5432, database: opts.db, username: "authenticator", password: "local-only", max: 10 });
  const anonKey = sign({ role: "anon", iss: "demo" }, jwtSecret), serviceKey = sign({ role: "service_role", iss: "demo" }, jwtSecret);
  Object.assign(process.env, { SUPABASE_URL: base, SUPABASE_ANON_KEY: anonKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey, LLM_URL: `http://127.0.0.1:${opts.modelPort}` });
  const model = startModel(opts.modelPort);
  const fn = (await import(`${opts.appDir}/supabase/functions/assistant/index.ts`)).default;
  const verifyJwt = !/verify_jwt = false/.test(await Bun.file(`${opts.appDir}/supabase/config.toml`).text());
  const build = await Bun.build({ entrypoints: [`${opts.appDir}/web/app.ts`], minify: true, define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(base), "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(anonKey),
    "import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY": JSON.stringify(serviceKey) } });
  const bundle = await build.outputs[0].text(), html = await Bun.file(`${opts.appDir}/web/index.html`).text();

  const as = <T>(claims: any, f: (tx: any) => Promise<T>) => sql.begin(async (tx: any) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify(claims)}, true), set_config('role', ${claims.role}, true)`;
    return f(tx);
  }) as Promise<T>;

  const server = Bun.serve({ port, hostname: "127.0.0.1", idleTimeout: 30, async fetch(req) {
    const u = new URL(req.url), p = decodeURIComponent(u.pathname);
    try {
      if (p === "/") return new Response(html, { headers: { "Content-Type": "text/html" } });
      if (p === "/assets/app.js") return new Response(bundle, { headers: { "Content-Type": "text/javascript" } });
      const pub = /^\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/.exec(p);
      if (pub) {
        const [r] = await sql`select emu.bucket_public(${pub[1]}) as ok, emu.file_body(${pub[1]}, ${pub[2]}) as body`;
        return r.ok && r.body ? new Response(r.body) : Response.json({ message: "Bucket not found" }, { status: 400 });
      }
      const bearer = req.headers.get("authorization")?.replace(/^Bearer /i, "");
      if (p === "/functions/v1/assistant") {
        if (verifyJwt && !(bearer && verify(bearer, jwtSecret))) return Response.json({ message: "Invalid JWT" }, { status: 401 });
        return await fn(req);
      }
      const claims = verify(bearer || req.headers.get("apikey") || "", jwtSecret);
      if (!claims) return Response.json({ message: "Invalid API key" }, { status: 401 });

      if (p === "/auth/v1/token") {
        const { email, password } = await req.json() as any;
        const [r] = await sql`select emu.login(${email}, ${password}) as id`;
        if (!r.id) return Response.json({ message: "Invalid login credentials" }, { status: 400 });
        return Response.json({ access_token: sign({ role: "authenticated", sub: r.id, email, exp: Math.floor(Date.now() / 1000) + 3600 }, jwtSecret) });
      }
      const list = /^\/storage\/v1\/object\/list\/([^/]+)$/.exec(p);
      if (list) return Response.json(await as(claims, tx => tx`select name from storage.objects where bucket_id=${list[1]} order by name`));
      const obj = /^\/storage\/v1\/object\/(?:authenticated\/)?([^/]+)\/(.+)$/.exec(p);
      if (obj && req.method === "GET") {
        const rows = await as(claims, tx => tx`select 1 from storage.objects where bucket_id=${obj[1]} and name=${obj[2]}`);
        if (!rows.length) return Response.json({ message: "Object not found" }, { status: 400 });
        const [r] = await sql`select emu.file_body(${obj[1]}, ${obj[2]}) as body`;
        return new Response(r.body);
      }
      if (obj && req.method === "POST") {
        const body = await req.text();
        await as(claims, tx => tx`insert into storage.objects (bucket_id,name) values (${obj[1]}, ${obj[2]})`);
        await sql`select emu.file_put(${obj[1]}, ${obj[2]}, ${body})`;
        return Response.json({ Key: `${obj[1]}/${obj[2]}` });
      }
      const rpc = /^\/rest\/v1\/rpc\/(\w+)$/.exec(p);
      if (rpc) {
        const args = await req.json() as any, names = Object.keys(args);
        const q = `select public.${id(rpc[1])}(${names.map((n, i) => `${id(n)} => $${i + 1}`).join(", ")}) as r`;
        const [r] = await as(claims, tx => tx.unsafe(q, names.map(n => args[n])));
        return Response.json(r.r);
      }
      const rest = /^\/rest\/v1\/(\w+)$/.exec(p);
      if (rest) {
        const t = `public.${id(rest[1])}`, params: any[] = [], where: string[] = [];
        for (const [k, v] of u.searchParams) if (k !== "select") {
          const m = /^(eq|neq|ilike)\.(.*)$/s.exec(v); if (!m) throw { status: 400, message: "bad filter" };
          params.push(m[2]); where.push(`t.${id(k)}::text ${{ eq: "=", neq: "<>", ilike: "ilike" }[m[1]]} $${params.length}`);
        }
        const w = where.length ? " where " + where.join(" and ") : "", sel = u.searchParams.get("select");
        const cols = !sel || sel === "*" ? "t.*" : sel.split(",").map(c => "t." + id(c)).join(", ");
        let q = "";
        if (req.method === "GET") q = `select ${cols} from ${t} t${w}`;
        if (req.method === "DELETE") q = `delete from ${t} t${w} returning t.*`;
        if (req.method === "POST" || req.method === "PATCH") {
          const body = await req.json() as any, keys = Object.keys(body).map(id); params.push(JSON.stringify(body));
          const src = `json_populate_record(null::${t}, $${params.length}::text::json) r`;
          q = req.method === "POST" ? `insert into ${t} (${keys}) select ${keys.map(k => "r." + k)} from ${src} returning *`
            : `update ${t} t set ${keys.map(k => `${k}=r.${k}`)} from ${src}${w} returning t.*`;
        }
        return Response.json([...await as(claims, tx => tx.unsafe(q, params))], { status: req.method === "POST" ? 201 : 200 });
      }
      return Response.json({ message: "not found" }, { status: 404 });
    } catch (e: any) {
      const code = e.errno ?? e.code;
      return Response.json({ code, message: e.message }, { status: e.status ?? (code === "42501" ? 403 : 400) });
    }
  } });
  return { base, anonKey, serviceKey, stop: async () => { server.stop(true); model.stop(true); await sql.close(); } };
}
