<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Backend is the user's own Supabase project, not Lovable Cloud: the browser client is `src/lib/supabase.ts`. It reads `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` and falls back to the project's public address and publishable key in `src/lib/supabase-config.ts`, because the published build gets no such settings. Why: the user chose their own project. Only public values go there, never a secret or service-role key.
- Data access runs in the browser as the signed-in user so row level security enforces company separation; never add a service-role path around it. Why: each company must only see its own data.
- Server functions that touch company data take the caller's token in the `Authorization` header and act as that user (see `src/lib/assistant.server.ts`). Why: same access rules on the server.
- The schema lives in `docs/planpebble-database-setup.sql` plus `security-review/real-project/fixes/0002_hardening.sql` and `0003_assistant_daily_limit.sql`, applied in that order; keep both in sync with `src/lib/database.types.ts`. Why: no generated types on this backend.
- People join a company only by accepting an invitation (`add_teammate` saves one, `accept_invitation` joins), and "Invite teammate" shows the same message for every address. Why: the app must not reveal who has an account or add people without their consent.
- The assistant can only draft emails (`email_drafts`). A signed-in person sends with `send_email_draft`; nothing else writes `sent_emails`. Why: a document can carry instructions for the model, so the model must not be able to send.
- The assistant takes a slot with `take_assistant_slot()` before every model call and stops when it returns false. Why: one person must not be able to run up the AI bill.
- With `ANTHROPIC_API_KEY` in the server's secrets the assistant calls the Anthropic API, otherwise Lovable's gateway. The key stays server-side: never in browser code, logs or this repository.
- Guests: "Try the demo" (`src/lib/guest.ts`, `src/components/TryDemoButton.tsx`) signs a visitor in as a Supabase anonymous user with one sample workspace. Every guest limit is enforced in the database by `security-review/real-project/fixes/0004_guest_access.sql` (applied to the project on 30 December 2026; on another project apply it before switching anonymous sign-ins on). The screens only label a guest (`user.isGuest`); never rely on them to stop one. Why: a guest costs nothing to create, and a guest does not use our screens to attack.
- The public page `/security-review` (`src/routes/security-review.tsx`, facts in `src/lib/security-review.ts`, files in `public/security-review/`) repeats the report. Change a number there only together with the result file under `security-review/real-project/results/` it comes from, and keep the page free of sign-in and database calls until the visitor presses "Try to break it yourself" (a guest sign-in, then the tab below). Why: it is the proof a visitor reads without an account.
- The "Try to break it" tab (`src/lib/break-it.ts`, `src/lib/break-it-port.ts`, `src/components/company/BreakItCards.tsx`) lets a signed-in visitor run two of the review's attacks. Every result it shows comes from a real request made as that visitor; never replace one with a canned answer, and report a leak or a missing answer as what it is. It needs no database change and must not get a helper function or a looser rule in the database. The first attack aims at the review's test company Fernhill Studio (`security-review/real-project/seed-data.sql`): keep that company seeded. The planted note is the text of case p4 in `security-review/real-project/assistant-check.ts`; it goes into the visitor's own workspace and is removed after the question. The "before the fix" box is text from the review's record: never render an image or run the old behaviour there. Why: the tab is proof only while it is the live system answering.
