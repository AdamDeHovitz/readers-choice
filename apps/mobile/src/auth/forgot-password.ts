import { authPaths, type ForgotPassword } from "@readers-choice/contract/auth";
import type { ActionResult } from "@readers-choice/contract/result";
import { API_URL } from "@/api/config";
import { createPost } from "./post";

const post = createPost({
  baseUrl: API_URL,
  fetch: (...args) => fetch(...args),
});

/** Ask for an email with a link to choose a new password. */
export function requestPasswordReset(
  input: ForgotPassword
): Promise<ActionResult> {
  return post(authPaths.forgotPassword, input);
}
