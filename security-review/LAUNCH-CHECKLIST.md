# Before you launch: checklist for an AI-built app on Supabase

A review finds problems. This list is what "fixed and ready" means afterwards. Each line can be checked, and most can be tested again automatically with `lab/tests/run.ts`, `lab/tests/catalog-check.sql` and `real-project/db-check.sql`.

## Keys
- [ ] Only the public key (anon or `sb_publishable_`) is in the website's code. Search the built site for `service_role` and `sb_secret_`.
- [ ] If a secret key was ever in the code or in the repository's history, it has been replaced. Deleting it from the code does not cancel copies.
- [ ] Keys for other services (AI, email, payments) live in the functions' secrets, not in the code.

## Database
- [ ] Row-level security is on for every table the API exposes.
- [ ] No rule is simply `true` on a table with customer data.
- [ ] Rules check that the person belongs to the company, not only that they are signed in.
- [ ] Users cannot write the tables that decide access: memberships, roles, profile flags.
- [ ] Every view has `security_invoker = true`, otherwise it skips the rules.
- [ ] `SECURITY DEFINER` functions set `search_path` and cannot be called by visitors unless that is intended.
- [ ] Visitors who are not signed in have no table rights they do not need.
- [ ] Updates cannot change the columns that say whose a row is (company, author).
- [ ] One request cannot create unlimited rows: companies, invitations, sample data.

## Files
- [ ] Buckets are private unless the files are meant for everyone.
- [ ] Storage rules check the company or the owner in the file path.
- [ ] A visitor cannot list file names.

## Login
- [ ] New accounts confirm their email address.
- [ ] Screens that add or invite people by email give the same answer for every address.
- [ ] Nobody becomes a member of anything without accepting.
- [ ] The list of allowed redirect addresses contains only your own domains.
- [ ] Login emails go out through your own email sender. The built-in one is meant for testing.

## Functions and the AI assistant
- [ ] Each function checks who is calling. The platform's token check alone does not prove a signed-in user.
- [ ] Functions use the caller's own access. The service key is used only where nothing else works, and never with values taken from the request or from the model.
- [ ] The company, the user and the record come from the checked request, never from what the model asks for.
- [ ] The assistant cannot send, delete or pay by itself. It prepares, and a signed-in person confirms.
- [ ] Each user has a limit on assistant requests, and the AI provider account has a spending cap.

## Running it
- [ ] Database changes are saved as migration files in the repository.
- [ ] You know what backups your plan gives you, and you have tried restoring one.
- [ ] Supabase's Security Advisor shows no errors.
- [ ] The project is on a plan that does not pause. Free projects pause after a week without activity.
- [ ] The attack tests are run again after every change the AI builder makes to database rules or functions.

A checklist covers the usual problems. It does not replace looking at what your app actually does.
