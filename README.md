# PlanPebble: an AI-built app, reviewed and hardened

PlanPebble is a small client portal for agencies: companies, teammates, documents, invoices, contract files and an AI assistant. An AI app builder (Lovable) generated it from one prompt on a real Supabase project. Then it was reviewed the way a client's app would be: every attack tried, every weak spot fixed, and the same checks repeated.

This repository holds all of it: the app as generated, the checks, the results, the fixes and the results after.

> **Demo only.** The app, the companies, the people and the amounts are invented. There is no client code or client data here.

## If you are a founder

**The question a review answers**

Can someone who should not see your customers' data get to it? And what else can a signed-in user do that you did not intend?

**What happened here**

1. The app was generated from [one prompt](security-review/real-project/lovable-prompt.md), with no security instructions beyond "each company must only see its own data".
2. Its database was checked on the real Supabase project as a visitor, as an outsider with an account, as a member of another company and as an ordinary member.
3. The weak spots were fixed, and the fixes were tested on the real project before they were applied.

**The result**

| | As generated | After the fixes |
|---|---|---|
| Attempts to read or change another company's data | 0 of 34 worked | 0 of 34 worked |
| Weak spots a signed-in user could use | 11 (8 in the database, 3 in the assistant's code) | 0 (1 more left to the owner's decision) |
| New attacks aimed at the fixes themselves | | 0 of 14 worked |
| Everyday actions that still work | 9 of 9 | 19 of 19 |
| Attacks repeated over the public web address, test users signed in | not run | 0 of 27 worked |
| Everyday actions over the public web address | not run | 9 of 9 |
| Planted instructions that made the assistant draft an email, live model | not run | 0 of 30 tries |
| Planted instructions that sent invoice data out through an image in the answer, live model | 10 of 10 tries | 0 of 10 tries |

The AI builder got the main thing right: one company could not reach another company's data. What it left open:

- "Add teammate" told anyone whether an email address had an account.
- An owner could put any registered person into their company without asking, and that person could not leave.
- One account could create any number of companies with sample data, in one request.
- A member could write into the "Sent emails" list directly, so the list was not a reliable record.
- A member could rewrite who created a document.
- Deleting a company left its contract files in storage with nobody able to see or remove them.
- Visitors without an account held every right on every table. Only the row rules stood between them and the data.
- From the code: the assistant saved an email as sent without a person confirming it, and had no usage limit.
- The assistant's answers could show an image from any address. A document could make the model put the invoice list into that address, and the browser would send it with no click.

**What a finding looks like**

> **"Add teammate" reveals who has an account**
>
> A new user creates a company and adds an email address. For a registered address the call succeeds. For any other address it answers "No account uses that email yet". Anyone can test a list of addresses against your user base.
>
> **Fix.** Invitations. The call gives the same answer for every address, and the invited person has to accept.
>
> **Retest.** Both addresses give the same answer, and the new company has one member: its owner.

Full lists: [before](security-review/real-project/results/before.txt), [after](security-review/real-project/results/after.txt), [over the public address](security-review/real-project/results/http.txt), [the assistant](security-review/real-project/results/assistant.txt), [the fixes](security-review/real-project/fixes/README.md), [launch checklist](security-review/LAUNCH-CHECKLIST.md).

**Honest limits**

- The before and after checks ran inside the database, acting as each kind of user. After the fixes, 27 attacks and 9 everyday actions, contract files included, also ran over the public API with the test users signed in. That run was not done on the app as generated. Of the login itself, only signing in and a wrong password were tested, not sign-up, password reset or guessing limits.
- Two of the assistant's findings come from reading its code, the image one was confirmed with a live model. After the fixes it was tried with a live model (`claude-haiku-5-5`): three kinds of planted instructions, ten tries each, none led to a draft, and a normal request led to the right draft 10 times of 10. That is a small sample of simple attacks, on the assistant's own code outside the running app, and not on Lovable's gateway model.
- The first review missed the image finding. The model followed that planted instruction every time, so the fix is in the app: answers show no images, and a link shows its full address. A person can still click a link whose address carries data. The "as generated" number is the same answers rendered the way the first version did, not a run of that version.
- The database fixes are applied to the project, and the app's code is changed to match (invitations, email drafts, the assistant's limit), see [the list](security-review/real-project/fixes/README.md). The new screens have not been clicked through in a browser yet.
- One thing was left as it is on purpose: any member can delete the company's documents. That is the owner's decision.
- A review covers the agreed scope. It is not a promise that nothing else is wrong.

**And when the builder gets it wrong**

This time the generated database rules were sound. Often they are not. [The lab](security-review/lab) is a practice copy of the same kind of app with the mistakes AI builders commonly make: 20 of 21 attacks work, including reading invoices without logging in. After the fixes none of 30 do. The four-page sample report is written from that lab: [PlanPebble_Sample_Security_Review.pdf](security-review/lab/report/PlanPebble_Sample_Security_Review.pdf).

## If you are a developer

| Path | What it is |
|---|---|
| `src/`, `docs/`, `supabase/` | The app as Lovable generated it (TanStack Start, Supabase) |
| `security-review/real-project/` | The checks that ran on the real Supabase project, the results, the fixes |
| `security-review/lab/` | A deliberately weak practice app with a local stand-in for Supabase, its attacks and its fixes |
| `security-review/LAUNCH-CHECKLIST.md` | What to check before real users sign up |

The history shows the order: the commits by Lovable are the app as generated, the commits after them are the review and the fixes.

### Run the database check on your own project

It needs no key. It runs in the SQL editor of a Supabase project you own, acts as a visitor or a test user for one statement at a time, and rolls everything back. See [security-review/real-project](security-review/real-project).

### Fixes worth copying

- Take table rights away from visitors and narrow them for signed-in users. Supabase grants everything by default, so the row rules are the only layer until you do.
- Column-level rights for updates, so `company_id` and `created_by` cannot be rewritten.
- Invitations that the invited person accepts, matched to a confirmed address, with one answer for every address.
- Limits inside the database for anything a single request can multiply.
- The assistant drafts, a person sends. No prompt wording reliably stops prompt injection, so the limit is in what the assistant is allowed to do.

## License

MIT, see [LICENSE](LICENSE).
