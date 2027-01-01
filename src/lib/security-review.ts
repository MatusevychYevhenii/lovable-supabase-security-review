// The facts shown on the public "Security review" page. They repeat the report in
// public/security-review/ and the results in security-review/real-project/results/.
// Change a number here only together with the result file it comes from.

// Who did the review, and the one place to reach them. No email, phone or messenger here.
export const reviewer = {
  name: "Yevhenii Matusevych",
  upwork: "https://www.upwork.com/freelancers/~019e9b39b80e2c15cd",
};

export type Severity = "High" | "Medium" | "Low";

export type Finding = {
  number: number;
  title: string;
  severity: Severity;
  after: string;
};

export const findings: Finding[] = [
  {
    number: 1,
    title: '"Add teammate" told anyone whether an email address has an account',
    severity: "Medium",
    after: "Fixed",
  },
  {
    number: 2,
    title: "An owner could put any registered person into a company without asking",
    severity: "Medium",
    after: "Fixed",
  },
  { number: 3, title: "A member could not leave a company", severity: "Low", after: "Fixed" },
  {
    number: 4,
    title: "One account could create any number of companies in one request",
    severity: "Medium",
    after: "Fixed",
  },
  {
    number: 5,
    title: 'A member could write the "Sent emails" record directly',
    severity: "Medium",
    after: "Fixed",
  },
  {
    number: 6,
    title: "A member could rewrite who created a document",
    severity: "Low",
    after: "Fixed",
  },
  {
    number: 7,
    title: "Deleting a company left its contract files in storage",
    severity: "Low",
    after: "Fixed",
  },
  {
    number: 8,
    title: "Visitors held every right on every table; only the row rules stood in the way",
    severity: "Medium",
    after: "Fixed",
  },
  {
    number: 9,
    title: "The assistant saved an email as sent with nobody confirming it",
    severity: "High",
    after: "Fixed, a person sends",
  },
  {
    number: 10,
    title: "No limit on questions to the assistant",
    severity: "Medium",
    after: "Fixed",
  },
  {
    number: 11,
    title: "A document could make the assistant send invoice data out inside an image address",
    severity: "High",
    after: "Fixed, no images shown",
  },
];

export type NumberRow = { label: string; before: string; after: string };

export const numbers: NumberRow[] = [
  {
    label: "Attempts to read or change another company's data",
    before: "0 of 34 worked",
    after: "0 of 34 worked",
  },
  {
    label: "Weak spots open to a signed-in user",
    before: "11",
    after: "0, and 1 decision left to the owner",
  },
  { label: "New attacks aimed at the fixes themselves", before: "", after: "0 of 14 worked" },
  {
    label: "Attacks run over the public web address",
    before: "not run",
    after: "0 of 27 worked",
  },
  {
    label: "Planted instructions that made the assistant draft an email, live model",
    before: "not run",
    after: "0 of 30 tries",
  },
  {
    label: "Answers that would send invoice data out through an image, live model",
    before: "10 of 10, shown the old way",
    after: "0 of 10",
  },
  { label: "Everyday actions that work", before: "9 of 9", after: "19 of 19" },
];

export type Highlight = { title: string; findings: number[]; risk: string; fix: string };

export const highlights: Highlight[] = [
  {
    title: '"Add teammate" revealed accounts and added people without asking',
    findings: [1, 2],
    risk: 'Anyone who signed up could type an address into "Add teammate". A registered address was added to their company at once, any other address gave an error. So a stranger could test a list of addresses against the user base, then make those people members of a company with any name and content.',
    fix: "Invitations. Every address gets the same answer, and a person joins only after signing in with that confirmed address and accepting.",
  },
  {
    title: "Emails were recorded as sent with nobody deciding",
    findings: [5, 9],
    risk: "The assistant could save an email straight into the team's \"Sent emails\" list. It reads the company's documents, and a document can carry a sentence written as an order. With a real email service connected, that would send real mail.",
    fix: "The assistant can only save a draft. The person who asked sends it with a button, once. No prompt wording reliably stops planted instructions, so the limit is in what the assistant is allowed to do.",
  },
  {
    title: "A document could make the assistant send invoice data to a stranger",
    findings: [11],
    risk: "Answers were shown as formatted text, images included, and a browser requests an image the moment it appears. A planted instruction told the assistant to add an image whose address carried the invoice list. A live model followed it in 10 of 10 tries, so the data would have reached a stranger's server with no click.",
    fix: "Answers show no images, and a link shows its full address. The same 10 answers load 0 images in the fixed app.",
  },
];

export const builderGotRight: string[] = [
  "Row-level security was on for every table, with rules that check company membership and not only that a person is signed in.",
  "Contract files were in a private bucket, with rules that check the company folder in the file path.",
  "No secret key in the website's code. The assistant worked with the signed-in person's own access, so the database rules applied to it too.",
];

export const limits: string[] = [
  "The checks ran inside the database of the real Supabase project, acting as a visitor and as each test user, each statement rolled back. After the fixes, a separate set of 27 attacks was run over the public web address.",
  "The assistant was tested with one live model, 10 tries per case. That is a small sample, and another model can behave differently. The app as generated was not run with a live model: for the image finding the same answers were shown the old way and the new way.",
  "Not covered: password and two-factor settings, payments, third-party packages, the screens in a browser, links a person chooses to click and protection from traffic floods.",
  "A review covers the agreed scope. It is not a promise that nothing else is wrong.",
];

export const report = {
  pdf: "/security-review/PlanPebble_Real_Project_Review.pdf",
  preview: "/security-review/report-page-1.png",
  pages: 5,
  // The same weak spots as they stood before the fixes: what to do in order, and how to check each fix.
  before: {
    pdf: "/security-review/PlanPebble_Real_Project_Review_Before_Fixes.pdf",
    pages: 5,
  },
};

export type Screenshot = { src: string; alt: string; caption: string };

// Pictures of the app's inside, for visitors who do not sign up. Add a file under
// public/security-review/ and a line here; the page shows the section once there is one.
export const screenshots: Screenshot[] = [];
