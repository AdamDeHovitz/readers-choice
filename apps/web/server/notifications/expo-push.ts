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
/** Expo's word for a phone that no longer has the app. */
const DEAD = "DeviceNotRegistered";
/** The app at Expo: `owner` and `slug` in apps/mobile/app.config.ts. */
const EXPO_PROJECT = "@adehovitz/readers-choice";

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: PushData;
}

/**
 * Expo's receipt for a message it took. Apple's answer is in the receipt some
 * minutes later: the only word on most phones that no longer have the app.
 */
export interface PushTicket {
  id: string;
  token: string;
}

export interface PushOutcome {
  /** Tokens to forget: phones without the app, or never this app's. */
  deadTokens: string[];
  /** To ask about later. */
  tickets: PushTicket[];
}

/** Expo's answer: a ticket per message, in order. */
const ticketsResponse = z.object({
  data: z.array(
    z.object({
      status: z.enum(["ok", "error"]),
      id: z.string().optional(),
      details: z.object({ error: z.string().optional() }).optional(),
    })
  ),
});

/** Expo's receipts, by id. Ones it doesn't have yet are left out. */
const receiptsResponse = z.object({
  data: z.record(
    z.string(),
    z.object({
      status: z.enum(["ok", "error"]),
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
): Promise<PushOutcome> {
  const url = pushUrl();
  if (!url) return { deadTokens: [], tickets: [] };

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
        return { deadTokens: [], tickets: [] };
      }
    })
  );
  return {
    deadTokens: results.flatMap((result) => result.deadTokens),
    tickets: results.flatMap((result) => result.tickets),
  };
}

/** Send up to BATCH_SIZE messages. */
async function sendBatch(
  url: string,
  batch: PushMessage[]
): Promise<PushOutcome> {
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
      const { deadTokens, tickets } = await sendBatch(url, ours);
      return { deadTokens: [...foreign, ...deadTokens], tickets };
    }
    throw new Error(`Expo answered ${response.status}`);
  }
  const { data: tickets } = ticketsResponse.parse(await response.json());
  const outcome: PushOutcome = { deadTokens: [], tickets: [] };
  for (const [i, ticket] of tickets.entries()) {
    const token = batch[i].to;
    if (ticket.status === "ok") {
      if (ticket.id) outcome.tickets.push({ id: ticket.id, token });
    } else if (ticket.details?.error === DEAD) {
      outcome.deadTokens.push(token);
    } else {
      // Not ticket.message: it can quote the token, which is an address.
      console.error("Expo refused a notification:", ticket.details?.error);
    }
  }
  return outcome;
}

/** The most receipts Expo hands out per request. */
export const RECEIPTS_PER_REQUEST = 1000;

/** What became of messages. `answered` are the ids Expo had a receipt for. */
export async function fetchReceipts(
  tickets: PushTicket[]
): Promise<{ answered: string[]; deadTokens: string[] }> {
  const url = pushUrl();
  if (!url) return { answered: [], deadTokens: [] };
  const response = await postWithRetries(
    url.replace(/\/send$/, "/getReceipts"),
    JSON.stringify({ ids: tickets.map((ticket) => ticket.id) })
  );
  if (!response.ok) throw new Error(`Expo answered ${response.status}`);
  const { data: receipts } = receiptsResponse.parse(await response.json());

  const answered: string[] = [];
  const deadTokens: string[] = [];
  for (const { id, token } of tickets) {
    const receipt = receipts[id];
    if (!receipt) continue;
    answered.push(id);
    if (receipt.status === "ok") continue;
    if (receipt.details?.error === DEAD) deadTokens.push(token);
    else console.error("Not delivered:", receipt.details?.error);
  }
  return { answered, deadTokens };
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
