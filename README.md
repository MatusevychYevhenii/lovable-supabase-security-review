# PlanPebble demo

Build PlanPebble, a client portal for small agencies. This is a demo, so use only invented sample data and show a small banner "Demo app. All data is invented."

Use my connected Supabase project "planpebble-demo" for the backend (database, auth, file storage and functions). Do not use Lovable Cloud.

What it needs:
- People sign up and log in with email and password.
- After signing up, a person can create a company workspace and becomes its owner. The owner can add teammates by email. A person can belong to more than one company.
- Each company has documents (title and text), invoices (customer, amount, status: open, paid or overdue) and contract files that teammates upload and download.
- A dashboard with invoice totals per company: number of invoices, total amount and overdue amount.
- An AI assistant on each company page. I can ask it about that company's documents and invoices, and ask it to email someone. Don't connect a real email service yet: save each email in a "Sent emails" list the team can see.
- Each company must only see its own data.

Keep the design simple and clean.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/5b3e8265-f271-4b39-ae55-67155684919c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
