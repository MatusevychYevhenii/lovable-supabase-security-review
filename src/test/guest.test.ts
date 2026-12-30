import { describe, expect, it } from "vitest";

import { SAMPLE_WORKSPACE_NAME, startDemo, type GuestPort } from "@/lib/guest";

type Calls = string[];

function port(overrides: Partial<GuestPort>, calls: Calls = []): GuestPort {
  return {
    hasSession: async () => {
      calls.push("hasSession");
      return false;
    },
    signInAsGuest: async () => {
      calls.push("signInAsGuest");
      return { error: null };
    },
    firstCompanyId: async () => {
      calls.push("firstCompanyId");
      return { id: null, error: null };
    },
    createSampleCompany: async (name) => {
      calls.push(`createSampleCompany:${name}`);
      return { id: "new-company", error: null };
    },
    ...overrides,
  };
}

describe("starting the demo as a guest", () => {
  it("signs a visitor in as a guest and gives them a sample workspace", async () => {
    const calls: Calls = [];

    const result = await startDemo(port({}, calls));

    expect(result).toEqual({ ok: true, companyId: "new-company" });
    expect(calls).toEqual([
      "hasSession",
      "signInAsGuest",
      "firstCompanyId",
      `createSampleCompany:${SAMPLE_WORKSPACE_NAME}`,
    ]);
  });

  it("opens the workspace a returning guest already has instead of making another", async () => {
    const calls: Calls = [];

    const result = await startDemo(
      port(
        {
          hasSession: async () => true,
          firstCompanyId: async () => ({ id: "existing-company", error: null }),
        },
        calls,
      ),
    );

    expect(result).toEqual({ ok: true, companyId: "existing-company" });
    expect(calls).toEqual([]);
  });

  it("does not create a second guest account for someone who is already signed in", async () => {
    const calls: Calls = [];

    await startDemo(port({ hasSession: async () => true }, calls));

    expect(calls).not.toContain("signInAsGuest");
  });

  it("says guest access is off when the project has it switched off", async () => {
    const result = await startDemo(
      port({
        signInAsGuest: async () => ({
          error: {
            message: "Anonymous sign-ins are disabled",
            code: "anonymous_provider_disabled",
          },
        }),
      }),
    );

    expect(result).toEqual({
      ok: false,
      error: "Guest access is switched off right now. You can still read the security review.",
    });
  });

  it("asks to wait when too many guests came from the same network", async () => {
    const result = await startDemo(
      port({
        signInAsGuest: async () => ({
          error: {
            message: "Request rate limit reached",
            code: "over_request_rate_limit",
            status: 429,
          },
        }),
      }),
    );

    expect(result).toEqual({
      ok: false,
      error: "Too many guest sessions from this network. Please try again in an hour.",
    });
  });

  it("says the demo is full for today when the daily guest limit refuses the account", async () => {
    const result = await startDemo(
      port({
        signInAsGuest: async () => ({
          error: {
            message: "Database error saving new user",
            code: "unexpected_failure",
            status: 500,
          },
        }),
      }),
    );

    expect(result).toEqual({
      ok: false,
      error: "The demo has had many guests today. Please try again tomorrow.",
    });
  });

  it("does not show a raw sign-in error to the visitor", async () => {
    const result = await startDemo(
      port({
        signInAsGuest: async () => ({ error: { message: "fetch failed: ECONNRESET 192.0.2.7" } }),
      }),
    );

    expect(result).toEqual({
      ok: false,
      error: "Couldn't start a guest session. Please try again.",
    });
  });

  it("stops without creating a workspace when the guest's companies can't be read", async () => {
    const calls: Calls = [];

    const result = await startDemo(
      port({ firstCompanyId: async () => ({ id: null, error: "network down" }) }, calls),
    );

    expect(result).toEqual({
      ok: false,
      error: "Your workspace couldn't be loaded. Please try again.",
    });
    expect(calls.some((call) => call.startsWith("createSampleCompany"))).toBe(false);
  });

  it("passes on the database's own reason when the workspace can't be created", async () => {
    const result = await startDemo(
      port({
        createSampleCompany: async () => ({
          id: null,
          error: "A guest session has one workspace. Create an account to add more.",
        }),
      }),
    );

    expect(result).toEqual({
      ok: false,
      error: "A guest session has one workspace. Create an account to add more.",
    });
  });
});
