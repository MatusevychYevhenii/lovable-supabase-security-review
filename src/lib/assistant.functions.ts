import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { runAssistant } from "./assistant.server";

const inputSchema = z.object({
  companyId: z.string().uuid(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(8000),
      }),
    )
    .min(1)
    .max(40),
});

// The caller's sign-in token arrives in the Authorization header and is verified in runAssistant.
export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data }) => runAssistant(data));
