"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { forgotPassword, resetPassword } from "@readers-choice/contract/auth";
import type { ActionResult } from "@readers-choice/contract/result";
import { UserError } from "@readers-choice/core/user-error";
import { createAdminClient } from "@/server/db";
import * as reset from "@/server/email/password-reset";
import * as verification from "@/server/email/verification";
import { settle } from "@/server/errors";

/**
 * The pages behind the links we email, and the form that asks for one.
 *
 * Not operations: nobody has to be signed in. The token in the link is what
 * authorizes the change, and it names the account.
 */

const EXPIRED = "This link has expired or was already used.";

export async function sendPasswordReset(input: {
  email: string;
}): Promise<ActionResult<void>> {
  return settle("Couldn't send the email. Please try again.", async () => {
    const { email } = parse(forgotPassword, input);
    if (!(await reset.requestPasswordReset(createAdminClient(), email))) {
      throw new UserError("Too many attempts. Please try again later.");
    }
  });
}

export async function chooseNewPassword(input: {
  token: string;
  password: string;
}): Promise<ActionResult<void>> {
  return settle("Couldn't change your password. Try again.", async () => {
    const { token, password } = parse(resetPassword, input);
    if (!(await reset.resetPassword(createAdminClient(), token, password))) {
      throw new UserError(EXPIRED);
    }
  });
}

export async function verifyEmail(token: string): Promise<ActionResult<void>> {
  return settle("Couldn't confirm your email. Try again.", async () => {
    if (!(await verification.verifyEmail(createAdminClient(), String(token)))) {
      throw new UserError(EXPIRED);
    }
    // They may be signed in here, on a page that asks them to do this.
    revalidatePath("/", "layout");
  });
}

function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new UserError(parsed.error.issues[0]?.message ?? "Invalid input");
}
