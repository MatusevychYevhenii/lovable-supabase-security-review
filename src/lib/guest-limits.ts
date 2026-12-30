// What a guest's question may cost. A guest account is free to create, so the model gets less from one:
// fewer and shorter messages, and fewer steps per question. The number of questions is limited in the
// database (take_assistant_slot); these limits bound the size of each one.

export const GUEST_ASSISTANT = {
  /** Newest messages of the conversation that are sent to the model. */
  maxMessages: 12,
  /** Characters kept from each message. */
  maxMessageChars: 2000,
  /** Characters across all messages that are sent. */
  maxTotalChars: 12000,
  /** Model calls per question (a registered person gets 5). */
  maxSteps: 2,
} as const;

type Message = { role: "user" | "assistant"; content: string };

/** The newest part of the conversation that fits a guest's budget. The newest message always stays. */
export function trimMessagesForGuest<T extends Message>(messages: readonly T[]): T[] {
  const kept: T[] = [];
  let total = 0;
  for (let i = messages.length - 1; i >= 0 && kept.length < GUEST_ASSISTANT.maxMessages; i--) {
    const original = messages[i];
    if (!original) continue;
    const content = original.content.slice(0, GUEST_ASSISTANT.maxMessageChars);
    if (kept.length > 0 && total + content.length > GUEST_ASSISTANT.maxTotalChars) break;
    total += content.length;
    kept.unshift({ ...original, content });
  }
  // The model expects the conversation to open with the person's own message.
  while (kept.length > 1 && kept[0]?.role !== "user") kept.shift();
  return kept;
}
