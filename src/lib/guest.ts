// The "Try the demo" flow: a visitor becomes a guest (a Supabase anonymous user) and gets one sample
// workspace of their own. No Supabase import here: the page passes in a small port, so the flow can be
// tested without a network. The database enforces every guest limit; this file only orders the steps.

export const SAMPLE_WORKSPACE_NAME = "Sample workspace";

export type GuestStart = { ok: true; companyId: string } | { ok: false; error: string };

type SignInError = {
  message: string;
  code?: string | undefined;
  status?: number | undefined;
};

export type GuestPort = {
  hasSession(): Promise<boolean>;
  signInAsGuest(): Promise<{ error: SignInError | null }>;
  firstCompanyId(): Promise<{ id: string | null; error: string | null }>;
  createSampleCompany(name: string): Promise<{ id: string | null; error: string | null }>;
};

/** What the visitor reads. The sign-in service's own text can hold internals, so it is never shown. */
function signInMessage(error: SignInError): string {
  if (error.code === "anonymous_provider_disabled") {
    return "Guest access is switched off right now. You can still read the security review.";
  }
  if (error.code === "over_request_rate_limit" || error.status === 429) {
    return "Too many guest sessions from this network. Please try again in an hour.";
  }
  // The project's daily guest limit refuses the new account inside the database.
  if (error.message.includes("Database error")) {
    return "The demo has had many guests today. Please try again tomorrow.";
  }
  return "Couldn't start a guest session. Please try again.";
}

/**
 * Opens the caller's workspace, creating the guest and the sample workspace when they don't exist yet.
 * Someone who is already signed in keeps their session: no second guest account is made.
 */
export async function startDemo(port: GuestPort): Promise<GuestStart> {
  if (!(await port.hasSession())) {
    const { error } = await port.signInAsGuest();
    if (error) return { ok: false, error: signInMessage(error) };
  }

  const existing = await port.firstCompanyId();
  if (existing.error) {
    return { ok: false, error: "Your workspace couldn't be loaded. Please try again." };
  }
  if (existing.id) return { ok: true, companyId: existing.id };

  const created = await port.createSampleCompany(SAMPLE_WORKSPACE_NAME);
  if (created.error || !created.id) {
    return {
      ok: false,
      error: created.error ?? "The sample workspace couldn't be created. Please try again.",
    };
  }
  return { ok: true, companyId: created.id };
}
