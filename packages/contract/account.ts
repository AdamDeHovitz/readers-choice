import { z } from "zod";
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
