// The four invented test users of the review, and where their passwords come from.
// No password is written in this repository: the person running the sign-in check keeps them
// in their own secret store and passes them in the environment.

export const TEST_USERS = [
  { name: "anna", email: "anna@fernhill.example", env: "REVIEW_PASSWORD_ANNA" },
  { name: "ben", email: "ben@fernhill.example", env: "REVIEW_PASSWORD_BEN" },
  { name: "mia", email: "mia@quillby.example", env: "REVIEW_PASSWORD_MIA" },
  { name: "eve", email: "eve@outsider.example", env: "REVIEW_PASSWORD_EVE" },
] as const;

export type TestUserName = (typeof TEST_USERS)[number]["name"];

/** Reads one password per test user. Stops with the names of the missing variables, never with a value. */
export function passwordsFromEnv(
  env: Record<string, string | undefined>,
): Record<TestUserName, string> {
  const missing = TEST_USERS.filter((u) => !(env[u.env] ?? "").trim()).map((u) => u.env);
  if (missing.length > 0) {
    throw new Error(
      `Set ${missing.join(", ")}: the test users' passwords, from your own secret store. See seed-users.sql.`,
    );
  }
  const out = {} as Record<TestUserName, string>;
  for (const u of TEST_USERS) out[u.name] = env[u.env] as string;
  return out;
}
