import { describe, expect, it } from "vitest";

import { GUEST_ASSISTANT, trimMessagesForGuest } from "@/lib/guest-limits";

const message = (role: "user" | "assistant", content: string) => ({ role, content });

describe("what a guest's question may send to the model", () => {
  it("leaves a short conversation as it is", () => {
    const messages = [message("user", "Which invoices are overdue?")];

    expect(trimMessagesForGuest(messages)).toEqual(messages);
  });

  it("keeps only the newest messages of a long conversation", () => {
    const messages = Array.from({ length: 40 }, (_, i) =>
      message(i % 2 === 0 ? "user" : "assistant", `message ${i}`),
    );

    const trimmed = trimMessagesForGuest(messages);

    expect(trimmed.length).toBeLessThanOrEqual(GUEST_ASSISTANT.maxMessages);
    expect(trimmed.at(-1)).toEqual(messages.at(-1));
  });

  it("starts with the visitor's own message, as the model requires", () => {
    const messages = Array.from({ length: 13 }, (_, i) =>
      message(i % 2 === 0 ? "user" : "assistant", `message ${i}`),
    );

    expect(trimMessagesForGuest(messages)[0]?.role).toBe("user");
  });

  it("cuts one very long message down to the guest size", () => {
    const trimmed = trimMessagesForGuest([message("user", "x".repeat(8000))]);

    expect(trimmed).toHaveLength(1);
    expect(trimmed[0]?.content.length).toBe(GUEST_ASSISTANT.maxMessageChars);
  });

  it("never sends more text in total than the guest budget", () => {
    const messages = Array.from({ length: 40 }, (_, i) =>
      message(i % 2 === 0 ? "user" : "assistant", "y".repeat(8000)),
    );

    const total = trimMessagesForGuest(messages).reduce((sum, m) => sum + m.content.length, 0);

    expect(total).toBeLessThanOrEqual(GUEST_ASSISTANT.maxTotalChars);
  });

  it("always keeps the newest question, even when it alone fills the budget", () => {
    const messages = [
      message("user", "old"),
      message("assistant", "older answer"),
      message("user", "z".repeat(8000)),
    ];

    const trimmed = trimMessagesForGuest(messages);

    expect(trimmed.at(-1)?.content.startsWith("z")).toBe(true);
  });
});
