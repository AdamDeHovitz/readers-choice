import { register } from "@readers-choice/contract/auth";
import { UserError } from "@readers-choice/core/user-error";
import { createAdminClient } from "@/server/db";
import { consumeRateLimit, getClientIp } from "@/server/rate-limit";
import {
  REGISTER_IP_LIMIT,
  registerAccount,
  REGISTRATION_REJECTED,
} from "@/server/registration";

/** The website's sign-up form. The app's is POST /api/v1/auth/register. */

const fail = (error: string, status: number) =>
  Response.json({ error }, { status });

const tooManyRequests = () =>
  fail("Too many attempts. Please try again later.", 429);

export async function POST(req: Request) {
  const db = createAdminClient();

  // Rate limit before looking at the body so every request counts.
  if (
    !(await consumeRateLimit(db, REGISTER_IP_LIMIT, getClientIp(req.headers)))
  ) {
    return tooManyRequests();
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request", 400);
  }
  const parsed = register.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Invalid request", 400);
  }

  try {
    const result = await registerAccount(db, parsed.data);
    if (result.kind === "rate_limited") return tooManyRequests();
    if (result.kind === "rejected") return fail(REGISTRATION_REJECTED, 400);
    return Response.json({ success: true });
  } catch (error) {
    if (error instanceof UserError) return fail(error.message, 400);
    console.error("Registration failed:", error);
    return fail("Registration failed", 500);
  }
}
