import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { after } from "next/server";
import { CONTACT_EMAIL } from "@readers-choice/core/contact";

export interface Email {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const TIMEOUT_MS = 10_000;

/**
 * Whether this deployment can send email. Only production has a Resend key.
 * EMAIL_OUTBOX, a file to append to instead of sending, is set by
 * scripts/dev-local.sh, and wins so local work can never email anyone.
 */
export function canSendEmail(): boolean {
  return Boolean(
    process.env.EMAIL_OUTBOX ||
      (process.env.RESEND_API_KEY && process.env.RESEND_EMAIL_DOMAIN)
  );
}

/**
 * Send once the response is out, so the person doesn't wait for it and can't
 * tell from the timing whether anything was sent. A failure is only logged.
 */
export function sendAfterResponse(send: () => Promise<void>): void {
  after(async () => {
    try {
      await send();
    } catch (error) {
      console.error("Couldn't send an email:", error);
    }
  });
}

/** Throws if the email wasn't accepted for delivery. */
export async function sendEmail(email: Email): Promise<void> {
  const outbox = process.env.EMAIL_OUTBOX;
  if (outbox) {
    await mkdir(path.dirname(outbox), { recursive: true });
    await appendFile(outbox, JSON.stringify(email) + "\n");
    return;
  }

  const key = process.env.RESEND_API_KEY;
  const domain = process.env.RESEND_EMAIL_DOMAIN;
  if (!key || !domain) throw new Error("Email isn't set up here");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...email,
      from: `Readers' Choice <noreply@${domain}>`,
      reply_to: CONTACT_EMAIL,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    // Resend's error, which names the problem but not the recipient's link.
    throw new Error(`Resend ${response.status}: ${await response.text()}`);
  }
}
