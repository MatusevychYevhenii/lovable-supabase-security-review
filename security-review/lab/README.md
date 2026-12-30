# The lab: a deliberately weak app

A practice copy of the same kind of app, with the mistakes AI builders commonly make: a table without row rules, rules that say `true`, a view that skips the rules, a public file bucket, a secret key in the website, an assistant that uses that key and obeys documents.

It runs locally. `emulator/` is a small stand-in for Supabase's API, login and storage on top of PostgreSQL, and the language model is replaced with a script that obeys every order it reads. That shows the worst case and repeats the same way each time. It does not measure how often a real model would be fooled.

| Path | What it is |
|---|---|
| `demo-app/before` | The weak version: schema and rules, the assistant function, the web client |
| `demo-app/after` | The fixes |
| `demo-app/seed.sql` | Invented data: two companies and an outsider |
| `tests/run.ts` | Every attack and every normal action, for both versions |
| `tests/catalog-check.sql` | Read-only queries that list risky settings. They can be pasted into the Supabase SQL editor |
| `tests/partial-fixes.sql` | Two fixes that look right and are not |
| `results/` | Output of the last run |
| `report/` | The sample report. `build_report.py` built its first edition, in an older layout |
| `live/` | Settings for pointing the same runner at a real project that uses the lab's schema. Not used for the Lovable app, whose tables are named differently |

## Run it

Needs [Bun](https://bun.sh), `psql` and a local PostgreSQL 15 or newer on port 5432. Tested with PostgreSQL 16 and Bun 1.4. There are no packages to install.

```sh
docker run -d --name planpebble-db -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:16
cd security-review/lab
PGADMIN_URL=postgresql://postgres:pw@localhost:5432 tests/all.sh
```

Expected last lines:

```
lab before: attacks that worked 20 of 21; features ok 7/7; controls ok 4/4
lab after: attacks that worked 0 of 30; features ok 12/12; controls ok 4/4
```

To try an attack by hand, run `bun tests/serve.ts before`. It prints `URL` and `ANON`, and then for example:

```sh
curl "$URL/rest/v1/invoices?select=customer,amount" -H "apikey: $ANON" -H "Authorization: Bearer $ANON"
```

## Passwords and keys here

The lab contains demo passwords (`demo-anna` and similar), a local database password and two signing strings. They exist only inside the local lab and protect nothing. The real project has users with the same invented names, with different, random passwords. No real key belongs in this repository.
