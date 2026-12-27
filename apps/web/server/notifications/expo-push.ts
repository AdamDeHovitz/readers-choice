import "server-only";
import { setTimeout as sleep } from "timers/promises";
import { z } from "zod";
import type { PushData } from "@readers-choice/contract/push-data";

/**
 * Sends through Expo's push service, which passes messages on to Apple.
 * https://docs.expo.dev/push-notifications/sending-notifications/
 */

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
/** Expo's limit per request. */
const BATCH_SIZE = 100;
/** Waits before trying a batch again. */
const RETRY_DELAYS_MS = [1_000, 4_000, 15_000];
const TIMEOUT_MS = 15_000;
/** The app at Expo: `owner` and `slug` in apps/mobile/app.config.ts. */
const EXPO_PROJECT = "@adehovitz/readers-choice";

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: PushData;
}

/** Expo's answer: a ticket per message, in order. */
const ticketsResponse = z.object({
  data: z.array(
    z.object({
      status: z.enum(["ok", "error"]),
      message: z.string().optional(),
      details: z.object({ error: z.string().optional() }).optional(),
    })
  ),
});

/** Expo's refusal of a batch that mixes projects: whose each token is. */
const mixedProjectsResponse = z.object({
  errors: z.tuple([
    z.object({
      code: z.literal("PUSH_TOO_MANY_EXPERIENCE_IDS"),
      details: z.record(z.string(), z.array(z.string())),
    }),
  ]),
});

/**
 * Where to send. Only production reaches real phones: anywhere else, sends
 * go to EXPO_PUSH_URL (scripts/fake-expo-push.mjs locally) or nowhere.
 */
function pushUrl(): string | null {
  return (
    process.env.EXPO_PUSH_URL ||
    (process.env.VERCEL_ENV === "production" ? EXPO_PUSH_URL : null)
  );
}

/**
 * Send messages, and return the tokens Expo says no longer have the app. A
 * batch that fails is logged and the rest still go. Nothing is thrown.
 */
export async function sendPushMessages(
  messages: PushMessage[]
): Promise<{ deadTokens: string[] }> {
  const url = pushUrl();
  if (!url) return { deadTokens: [] };

  const batches: PushMessage[][] = [];
  for (let i = 0; i < messages.length; i += BATCH_SIZE) {
    batches.push(messages.slice(i, i + BATCH_SIZE));
  }
  const results = await Promise.all(
    batches.map(async (batch) => {
      try {
        return await sendBatch(url, batch);
      } catch (error) {
        console.error(`Sending ${batch.length} notifications failed:`, error);
        return [];
      }
    })
  );
  return { deadTokens: results.flat() };
}

/**
 * Send up to BATCH_SIZE messages; returns the tokens among them to forget:
 * phones without the app, and tokens that were never this app's.
 */
async function sendBatch(url: string, batch: PushMessage[]): Promise<string[]> {
  const response = await postWithRetries(
    url,
    JSON.stringify(batch.map((message) => ({ ...message, sound: "default" })))
  );
  if (!response.ok) {
    const foreign = foreignTokens(await response.json().catch(() => null));
    const ours = batch.filter((message) => !foreign.has(message.to));
    // Fewer messages each time, so this ends.
    if (ours.length < batch.length) {
      console.error(`Dropped ${foreign.size} tokens of another Expo project`);
      return [...foreign, ...(await sendBatch(url, ours))];
    }
    throw new Error(`Expo answered ${response.status}`);
  }
  const { data: tickets } = ticketsResponse.parse(await response.json());
  const dead: string[] = [];
  for (const [i, ticket] of tickets.entries()) {
    if (ticket.status === "ok") continue;
    if (ticket.details?.error === "DeviceNotRegistered") {
      dead.push(batch[i].to);
    } else {
      // Not ticket.message: it can quote the token, which is an address.
      console.error("Expo refused a notification:", ticket.details?.error);
    }
  }
  return dead;
}

/**
 * A made-up token can belong to another project, and one is enough for Expo to
 * refuse the whole batch. Returns those, if that's why this one was refused.
 * None if Expo doesn't know our own project: then the name here is wrong.
 */
function foreignTokens(refusal: unknown): Set<string> {
  const parsed = mixedProjectsResponse.safeParse(refusal);
  if (!parsed.success) return new Set();
  const { [EXPO_PROJECT]: ours, ...others } = parsed.data.errors[0].details;
  return new Set(ours ? Object.values(others).flat() : []);
}

/**
 * Try again when Expo is busy or down. A request that got no answer isn't
 * retried: it may have arrived, and people would be told twice.
 */
async function postWithRetries(url: string, body: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const busy = response.status === 429 || response.status >= 500;
    if (!busy || attempt >= RETRY_DELAYS_MS.length) return response;
    await sleep(RETRY_DELAYS_MS[attempt]);
  }
}
