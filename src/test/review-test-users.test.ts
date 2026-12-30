import { describe, expect, it } from "vitest";

import { passwordsFromEnv, TEST_USERS } from "../../security-review/real-project/test-users";

const full = {
  REVIEW_PASSWORD_ANNA: "value-for-anna",
  REVIEW_PASSWORD_BEN: "value-for-ben",
  REVIEW_PASSWORD_MIA: "value-for-mia",
  REVIEW_PASSWORD_EVE: "value-for-eve",
};

describe("the test users' passwords for the sign-in check", () => {
  it("come from the environment, one per test user", () => {
    expect(passwordsFromEnv(full)).toEqual({
      anna: "value-for-anna",
      ben: "value-for-ben",
      mia: "value-for-mia",
      eve: "value-for-eve",
    });
  });

  it("names every missing variable and stops", () => {
    expect(() => passwordsFromEnv({ REVIEW_PASSWORD_ANNA: "value-for-anna" })).toThrow(
      /REVIEW_PASSWORD_BEN, REVIEW_PASSWORD_MIA, REVIEW_PASSWORD_EVE/,
    );
  });

  it("treats an empty value as missing", () => {
    expect(() => passwordsFromEnv({ ...full, REVIEW_PASSWORD_MIA: "  " })).toThrow(
      /REVIEW_PASSWORD_MIA/,
    );
  });

  it("never repeats a password in its error", () => {
    let message = "";
    try {
      passwordsFromEnv({ REVIEW_PASSWORD_ANNA: "value-for-anna" });
    } catch (error) {
      message = String(error);
    }
    expect(message).not.toContain("value-for-anna");
  });

  it("covers the four invented users and no real address", () => {
    expect(TEST_USERS.map((u) => u.email)).toEqual([
      "anna@fernhill.example",
      "ben@fernhill.example",
      "mia@quillby.example",
      "eve@outsider.example",
    ]);
  });
});
