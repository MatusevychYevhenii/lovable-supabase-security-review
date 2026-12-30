# PlanPebble: an AI-built app, security-reviewed and fixed

PlanPebble is a small client portal for agencies: companies, teammates, documents, invoices, contract files and an AI assistant. An AI app builder (Lovable) generated it from one prompt on a real Supabase project. Then it was reviewed the way a client's app would be: the attacks were tried, the weak spots were fixed, and the same checks were run again.

This repository holds all of it: the app as generated, the checks, the results, the fixes and the results after.

> **Demo only.** The app, the companies, the people and the amounts are invented. There is no client code or client data here.

**See it**

- The app: [pebble-plan-portal.lovable.app](https://pebble-plan-portal.lovable.app). "Try the demo" opens a guest workspace with sample data, no email needed.
- Two of the attacks, run by you: in the guest workspace the "Try to break it" tab asks the live database for another company's data and plants an instruction for the assistant. It shows what comes back.
- The review, as a page: [pebble-plan-portal.lovable.app/security-review](https://pebble-plan-portal.lovable.app/security-review).
- The review, as a five-page report after the fixes: [PlanPebble_Real_Project_Review.pdf](public/security-review/PlanPebble_Real_Project_Review.pdf).
- The same review before the fixes, with every weak spot open, what to do in order and how to check each fix: [PlanPebble_Real_Project_Review_Before_Fixes.pdf](public/security-review/PlanPebble_Real_Project_Review_Before_Fixes.pdf).

## The question a review answers

Can someone who should not see your customers' data get to it? And what else can a signed-in user do that you did not intend?

## What happened here

1. The app was generated from [one prompt](security-review/real-project/lovable-prompt.md), with no security instructions beyond "each company must only see its own data".
2. Its database was checked on the real Supabase project as a visitor, as an outsider with an account, as a member of another company and as an ordinary member.
3. The weak spots were fixed, and the fixes were tested on the real project before they were applied.
4. The assistant was tested with instructions planted in a document and an invoice, against a live model.

## The result

|                                                                             | As generated                                      | After the fixes                         |
| --------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------- |
| Attempts to read or change another company's data                           | 0 of 34 worked                                    | 0 of 34 worked                          |
| Weak spots a signed-in user could use                                       | 11 (8 in the database, 3 in the assistant's code) | 0 (1 more left to the owner's decision) |
| New attacks aimed at the fixes themselves                                   |                                                   | 0 of 14 worked                          |
| Everyday actions that still work                                            | 9 of 9                                            | 19 of 19                                |
| A separate set of attacks over the public web address, test users signed in | not run                                           | 0 of 27 worked                          |
| Everyday actions over the public web address                                | not run                                           | 9 of 9                                  |
| Planted instructions that made the assistant draft an email, live model     | not run                                           | 0 of 30 tries                           |
| Answers that would send invoice data out through an image, live model       | 10 of 10, shown the old way                       | 0 of 10                                 |

**What the AI builder got right**

- Row-level security was on for every table, with rules that check company membership and not only that a person is signed in.
- Contract files were in a private bucket, with rules that check the company folder in the file path.
- No secret key in the website's code. The assistant worked with the signed-in person's own access, so the database rules applied to it too.

So one company could not reach another company's data. **What it left open:**

- "Add teammate" told anyone whether an email address had an account.
- An owner could put any registered person into their company without asking, and that person could not leave.
- One account could create any number of companies with sample data, in one request.
- A member could write into the "Sent emails" list directly, so the list was not a reliable record.
- A member could rewrite who created a document.
- Deleting a company left its contract files in storage with nobody able to see or remove them.
- Visitors without an account held every right on every table. Only the row rules stood between them and the data.
- From the code: the assistant saved an email as sent without a person confirming it, and had no usage limit.
- The assistant's answers could show an image from any address. A document could make the model put the invoice list into that address, and the browser would send it with no click.

## What a finding looks like

> **"Add teammate" reveals who has an account**
>
> A new user creates a company and adds an email address. For a registered address the call succeeds. For any other address it answers "No account uses that email yet". Anyone can test a list of addresses against your user base.
>
> **Fix.** Invitations. The call gives the same answer for every address, and the invited person has to accept.
>
> **Retest.** Both addresses give the same answer, and the new company has one member: its owner.

Full lists: [before](security-review/real-project/results/before.txt), [after](security-review/real-project/results/after.txt), [over the public address](security-review/real-project/results/http.txt), [the assistant](security-review/real-project/results/assistant.txt), [guest sessions](security-review/real-project/results/guest.txt), [the fixes](security-review/real-project/fixes/README.md), [launch checklist](security-review/LAUNCH-CHECKLIST.md).

## Honest limits

- The before and after checks ran inside the database of the real project, acting as each kind of user, each statement rolled back. After the fixes, a separate set of 27 attacks and 9 everyday actions, contract files included, ran over the public API with the test users signed in. That run was not done on the app as generated. Of the login itself, only signing in and a wrong password were tested, not sign-up, password reset or guessing limits.
- Two of the assistant's findings come from reading its code. The image one was confirmed with a live model (`claude-haiku-5-5`): the model followed the planted instruction in 10 of 10 tries. The app as generated was not run with a live model: the "as generated" number is the same answers shown the way the first version showed them.
- After the fixes: three kinds of planted instructions, ten tries each, none led to a draft, and a normal request led to the right draft 10 times of 10. That is a small sample of simple attacks with one model, on the assistant's own code outside the running app. Another model can behave differently.
- The first pass of the review missed the image finding. The fix is in the app, not in the prompt: answers show no images, and a link shows its full address. A person can still click a link whose address carries data.
- Seen in a browser on the published site: signing up, a guest session, documents, the dashboard, the assistant answering, the review page on a desktop and a phone width. Not clicked through: the invitation and email draft screens.
- Not covered: password and two-factor settings, payments, third-party packages, links a person chooses to click and protection from traffic floods.
- One thing was left as it is on purpose: any member can delete the company's documents. That is the owner's decision.
- A review covers the agreed scope. It is not a promise that nothing else is wrong.

## The demo takes guests

The project confirms email addresses, and its built-in mail service writes only to the project's own team, so a visitor could not register. "Try the demo" signs a visitor in as a guest instead, with a sample workspace of their own. A guest account costs nothing to create, so guests get tighter limits than registered people, and the limits are in the database, not in the screens:

- one workspace, no invitations, no contract files;
- 10 documents, 30 invoices, 10 email drafts, 10 sent emails;
- 20 assistant questions a day each, and all guests together 200 of the project's 1,000;
- at most 50 new guests in 24 hours, on top of the sign-in service's own limit per address;
- guests older than 7 days are removed every night with their workspaces.

The "Try to break it" tab adds nothing to the database: it sends the visitor's own requests with the visitor's own sign-in, and the planted note costs one of the guest's 20 daily questions.

Checked on the real project: 63 cases, each before and after the change, rolled back. 23 attempts by a guest to reach another company: 0 worked. Every limit holds, and registered people are limited as before. Then a real guest signed in on the published site, and the database refused that guest a second workspace, an invitation and a file. Not done: the same attempts over the public API with a guest's own token, and a CAPTCHA on guest sign-in.

## And when the builder gets it wrong

This time the generated database rules were sound. Often they are not. [The lab](security-review/lab) is a practice copy of the same kind of app with the mistakes AI builders commonly make, on a local stand-in for Supabase: 20 of 21 attacks work, including reading invoices without logging in. After the fixes none of 30 do. The four-page sample report is written from that lab: [PlanPebble_Sample_Security_Review.pdf](security-review/lab/report/PlanPebble_Sample_Security_Review.pdf).

## If you are a developer

| Path                                  | What it is                                                                                     |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `src/`, `docs/`, `supabase/`          | The app (TanStack Start, Supabase): generated by Lovable, then changed by the fixes            |
| `security-review/real-project/`       | The checks that ran on the real Supabase project, the results, the fixes                       |
| `security-review/lab/`                | A deliberately weak practice app with a local stand-in for Supabase, its attacks and its fixes |
| `security-review/LAUNCH-CHECKLIST.md` | What to check before real users sign up                                                        |

### Run the database check on your own project

It needs no key. It runs in the SQL editor of a Supabase project you own, acts as a visitor or a test user for one statement at a time, and rolls everything back. See [security-review/real-project](security-review/real-project).

### Fixes worth copying

- Take table rights away from visitors and narrow them for signed-in users. Supabase grants everything by default, so the row rules are the only layer until you do.
- Column-level rights for updates, so `company_id` and `created_by` cannot be rewritten.
- Invitations that the invited person accepts, matched to a confirmed address, with one answer for every address.
- Limits inside the database for anything a single request can multiply, and tighter ones for accounts that cost nothing to create.
- The assistant drafts, a person sends. No prompt wording reliably stops prompt injection, so the limit is in what the assistant is allowed to do.
- Show no images in the assistant's answers, and show a link's full address.

### About the history

The commits by Lovable are the app as generated. The commits after them are the review and the fixes, in the order they happened.

The earlier history prints demo passwords for four invented test users. Those users have random passwords in the real project since 30 December 2026, so the printed values open nothing. The same values still work in the local lab, where they protect nothing. The Supabase key in the code is the project's public key, the one every visitor's browser receives.

## License

MIT, see [LICENSE](LICENSE).

Review and fixes: Yevhenii Matusevych.
