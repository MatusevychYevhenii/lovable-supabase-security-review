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

The app has no "delete company" screen, so the rule about contract files is enforced by the database alone.

## Checks beyond the database

- `../http-check.ts` asks the same questions over the public API with the test users signed in, including the file checks that cannot run in SQL.
- `../assistant-check.ts` plants instructions in a document and in an invoice and counts how often a live model drafts an email nobody asked for, or puts data into an image address in its answer.

## Settings to check in the Supabase dashboard

- Authentication: "Confirm email" stays on. Invitations trust a confirmed address. With confirmation off, anyone could register an invited address first.
- Authentication: leaked-password protection and a minimum password length.
- API: only the `public` schema is exposed.

## Limits of these fixes

- The assistant limit counts per calendar minute, so a burst across two minutes can reach 40.
- The daily limits count the last 24 hours. The project-wide limit means one busy day can stop the assistant for everyone until usage drops; raise it when real usage needs it.
- An owner can still invite any address, up to 50 open invitations per company. The invited person sees the company name, nothing else.
- The app in this demo saves emails to a list and does not send real mail. With real sending, add a daily limit per company.
