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
| No limit on assistant questions | 20 per person per minute, counted in the database | database + app |

Not changed, on purpose: any member can delete the company's documents. In a shared workspace that can be what the owner wants. It is the owner's decision, so the review lists it and leaves it.

## Database

`0002_hardening.sql`. Tested on the real project before applying: `../db-check-after.sql` runs it inside every test case and rolls it back. Results in `../results/after.txt`.

Supabase's Security Advisor will still warn that signed-in users can call the app's functions. That is how the app talks to the database. Each function checks the caller itself, and the tests call each one as a visitor, an outsider and a member.

## App code that has to change with it

Apply the migration and these together. With only the migration, "Add teammate" still works but shows nothing, and the assistant's emails are refused.

1. Team tab: show open invitations to the owner, with Cancel. Show "You are invited to ..." to the invited person, with Accept and Decline (`my_invitations`, `accept_invitation`, `decline_invitation`). Add "Leave company" for members (`leave_company`).
2. Team tab: after "Add teammate", say "Invitation saved" for every address. Do not show whether the address has an account.
3. Assistant, server side: call `take_assistant_slot()` first and stop with "Too many questions, try again in a minute" when it returns false.
4. Assistant, server side: the email tool inserts into `email_drafts`, not `sent_emails`. Rename it so the model does not claim an email was sent.
5. Assistant panel: show drafts with Send and Discard. Send calls `send_email_draft(id)`.
6. Company settings: before deleting a company, delete its files through the storage API, then the company.

## Settings to check in the Supabase dashboard

- Authentication: "Confirm email" stays on. Invitations trust a confirmed address. With confirmation off, anyone could register an invited address first.
- Authentication: leaked-password protection and a minimum password length.
- API: only the `public` schema is exposed.

## Limits of these fixes

- The assistant limit counts per calendar minute, so a burst across two minutes can reach 40.
- An owner can still invite any address, up to 50 open invitations per company. The invited person sees the company name, nothing else.
- The app in this demo saves emails to a list and does not send real mail. With real sending, add a daily limit per company.
