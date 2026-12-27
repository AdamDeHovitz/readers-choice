import { z } from "zod";
import { keys } from "./keys";
import { defineContract } from "./operation";

/** The signed-in person's own account. Never offered to AI apps. */

export const deleteAccount = defineContract({
  name: "account.delete",
  kind: "mutation",
  description:
    "Permanently delete the user's own account and personal data. Clubs where they're the only admin pass to the member who joined first; clubs with no other members are deleted.",
  input: z.object({}),
  output: z.void(),
});

export const emailStatus = defineContract({
  name: "account.emailStatus",
  kind: "query",
  description:
    "The user's email address, and whether they've proved it's theirs. Until they do, they can't join or start a club.",
  input: z.object({}),
  output: z.object({ email: z.string(), isVerified: z.boolean() }),
  cacheKey: () => keys.emailStatus(),
});

export const resendVerification = defineContract({
  name: "account.resendVerification",
  kind: "mutation",
  description:
    "Email the user a new link to verify their address. Does nothing if it's already verified.",
  input: z.object({}),
  output: z.void(),
});
