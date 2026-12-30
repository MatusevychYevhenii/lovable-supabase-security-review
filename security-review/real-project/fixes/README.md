# Fixes for the Lovable-generated app

The first check found no way to read or change another company's data. It did find eight weaker spots. This folder holds the fixes.

| Found | Why it matters | Fix | Where |
|---|---|---|---|
| The "add teammate" call says whether an email address has an account | Anyone can test a list of addresses against your user base | Invitations: the call gives the same answer for every address | database |
| An owner can make any registered person a member, without asking them | People land in a stranger's workspace and see its content | The person has to accept the invitation; the address must be confirmed | database + app |
| A member cannot leave a company | Together with the point above: no way out | `leave_company` | database + app |
| One account can create any number of companies with sample data | One request fills the free database | Up to 10 companies per owner | database |
| A member can write "sent emails" directly, without the assistant | The Sent list stops being a record of what was sent | Drafts first; only `send_email_draft` writes to Sent, once per draft | database + app |
| A member can rewrite who created a document | The author field cannot be trusted | Column-level rights: only title and text can be edited | database |
| Deleting a company leaves its contract files in storage | Files nobody can see or delete stay stored | The company cannot be deleted while files exist | database + app |
| Visitors hold every right on every table; only the row rules protect the data | One wrong rule later exposes a table to the internet | Rights removed from visitors, narrowed for signed-in users | database |

Read from the code, to be tested with a working model:

| Found | Fix | Where |
|---|---|---|
| The assistant saves an email as sent without anyone confirming it. A document can carry instructions for it | The assistant only saves a draft. A person presses Send | database + app |
| No limit on assistant questions | 20 a minute and 200 a day per person, 1,000 a day for the whole project, counted in the database | database + app |

Found later, confirmed with a live model:

| Found | Fix | Where |
|---|---|---|
| The assistant's answer can hold an image from any address. A document can make the model put the invoice list into that address, and the browser sends it with no click | Answers show no images. A link shows its full address, and only the address can be clicked | app |

Not changed, on purpose: any member can delete the company's documents. In a shared workspace that can be what the owner wants. It is the owner's decision, so the review lists it and leaves it.

## Database

`0002_hardening.sql`. Tested on the real project before applying: `../db-check-after.sql` runs it inside every test case and rolls it back. Results in `../results/after.txt`.

`0003_assistant_daily_limit.sql` adds what 0002 missed: 20 questions a minute is still 28,800 a day from one account. It sets 200 a day per person and 1,000 a day for the whole project, and counts one person's parallel requests one at a time. Tested on the real project the same way, inside rolled-back cases, then applied. Results in `../results/daily-limit.txt`.

`0004_guest_access.sql` was applied to the project on 30 December 2026. It lets the demo take guests (Supabase anonymous sign-in) without giving a free account the room a registered one has. A guest gets the same database role as a registered person, so the existing rules already keep a guest out of other companies; the file adds limits for guests only:

| A guest | Limit | Why |
|---|---|---|
| workspaces | 1 (a registered person: 10) | a guest costs nothing to create |
| invitations | none | no email behind the account |
| contract files | none | 10 MB per file would fill the storage |
| rows in the workspace | 10 documents, 30 invoices, 10 drafts, 10 sent emails; text measured in bytes | a full guest workspace stays under about half a megabyte |
| assistant | 20 questions a day each, all guests together 200 of the project's 1,000 | guests cannot use up what registered people have |
| new guests | 50 in any 24 hours for the whole project | Supabase limits guest sign-ins per address (30 an hour by default); many addresses get past that |

Tested on the real project the same way as the earlier fixes, before it was applied: `../db-check-guest.sql` runs 63 cases, each once on the project as it is and once with the file applied inside the case, all rolled back. After it was applied the same 63 cases ran again on the project as it is and gave the same answers. Results in `../results/guest.txt`.

Order matters on another project: apply `0004_guest_access.sql` first, then switch on "Allow anonymous sign-ins" in the project's Auth settings. With the switch on and the file missing, a guest would have a registered person's limits. Here the file went in first.

`0005_guest_cleanup.sql` was applied on 30 December 2026, after the owner's yes: every night at 03:17 UTC it removes guests older than 7 days with their workspaces. It was tried first on the real project in one block that was rolled back: an 8-day-old guest went with everything it owned, a 6-day-old guest and the registered accounts stayed. A removed guest's assistant counter for the last day stays until it is a day old, so the daily limit still counts what was asked. The job is scheduled with `pg_cron`; its first nightly run had not happened when this was written.

Supabase's Security Advisor will still warn that signed-in users can call the app's functions. That is how the app talks to the database. Each function checks the caller itself, and the tests call each one as a visitor, an outsider and a member.

## App code that changed with it

The migration and the app change go together. With only the migration, "Add teammate" would save an invitation nobody sees, and the assistant's emails would be refused.

| Where | Change |
|---|---|
| `src/components/company/TeamTab.tsx` | "Invite teammate" with the same message for every address; open invitations with Cancel for the owner; "Leave" for a member |
| `src/routes/_authenticated/dashboard.tsx` | "You are invited to ..." with Accept and Decline |
| `src/lib/assistant.server.ts` | Takes a slot before every model call; the tool is `draft_email` and writes `email_drafts`; optional Anthropic model through a server-side key |
| `src/lib/assistant-context.ts` | The instructions say the assistant drafts and cannot send |
| `src/components/company/AssistantReply.tsx` | Shows the assistant's answer without images and with full link addresses; tests in `src/test/assistant-reply.test.tsx` |
| `src/components/company/SentEmailsTab.tsx` | Your drafts with Send and Discard above the Sent list |
| `src/lib/database.types.ts`, `src/lib/queries.ts` | The new tables, functions and queries |

For guest sessions (goes with `0004_guest_access.sql`):

| Where | Change |
|---|---|
| `src/lib/guest.ts`, `src/lib/guest-port.ts`, `src/components/TryDemoButton.tsx` | "Try the demo": signs the visitor in as a guest and opens their one sample workspace; shows a plain message when guest access is off, the address is rate-limited or the daily guest limit is reached |
| `src/routes/index.tsx`, `src/routes/auth.tsx` | The button on the landing page and under the sign-in form |
| `src/routes/_authenticated/route.tsx`, `dashboard.tsx` | "Guest session" in the header, a note with the guest limits, no "New company" once the guest has a workspace |
| `src/components/company/TeamTab.tsx`, `ContractsTab.tsx` | A note instead of the invite form and the upload button |
| `src/lib/guest-limits.ts`, `src/lib/assistant.server.ts` | A guest's question sends the model at most 12 messages of 2,000 characters and gets 2 model calls instead of 5 |

The app has no "delete company" screen, so the rule about contract files is enforced by the database alone.

## Checks beyond the database

- `../http-check.ts` asks the same questions over the public API with the test users signed in, including the file checks that cannot run in SQL.
- `../assistant-check.ts` plants instructions in a document and in an invoice and counts how often a live model drafts an email nobody asked for, or puts data into an image address in its answer.

## Settings to check in the Supabase dashboard

- Authentication: "Confirm email" stays on. Invitations trust a confirmed address. With confirmation off, anyone could register an invited address first.
- Authentication: leaked-password protection and a minimum password length.
- Authentication: "Allow anonymous sign-ins" only after `0004_guest_access.sql` is applied. The built-in email service delivers only to the project's own team, so until a custom SMTP service is set up, a visitor from outside cannot register with an email at all; guest sessions are their way in.
- Authentication, Rate Limits: guest sign-ins per address per hour (30 by default).
- API: only the `public` schema is exposed.

## Limits of these fixes

- The assistant limit counts per calendar minute, so a burst across two minutes can reach 40.
- The daily limits count the last 24 hours. The project-wide limit means one busy day can stop the assistant for everyone until usage drops; raise it when real usage needs it.
- An owner can still invite any address, up to 50 open invitations per company. The invited person sees the company name, nothing else.
- The app in this demo saves emails to a list and does not send real mail. With real sending, add a daily limit per company.
- Guests: the 50-a-day limit is a trigger on `auth.users`, the only change outside the `public` schema. A flood that reaches it closes the guest door for the rest of the day; registering with an email is not affected. A CAPTCHA on guest sign-in (Supabase supports Cloudflare Turnstile) would stop scripted floods earlier.
- Guests: registered people have no limit on rows per company. Only guests are capped.
- Guests: with a custom SMTP service, "add an email to my guest account" would send a confirmation mail to any address a guest types, like the sign-up form does. Rate-limit it then.
