import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { signAccessToken } from "@/server/oauth/access-tokens";
import { oauthUrls } from "@/server/oauth/config";

const state = vi.hoisted((): { db: unknown } => ({ db: null }));
vi.mock("@/server/db", () => ({ createAdminClient: () => state.db }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { serveMcp } from "./mcp";

const SITE = "https://readers-choice.example";
const urls = oauthUrls(SITE);

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", "test-secret-at-least-32-characters-long");
});

const liveGrant = {
  data: {
    id: "grant-1",
    user_id: "me",
    client_id: "app",
    scope: "read",
    resource: urls.resource,
    redirect_uri: "https://app.example/cb",
    users: { name: "Me" },
  },
};

/** List the tools, with the grant and the rate limit answering as given. */
async function listTools(grant: object, withinLimit: boolean) {
  const { db, calls } = fakeDb([grant, { data: withinLimit }]);
  state.db = db;
  const { token } = await signAccessToken(
    { userId: "me", clientId: "app", grantId: "grant-1", scope: "read" },
    urls
  );
  const response = await serveMcp(
    new Request(urls.resource, {
      method: "POST",
      headers: {
        host: new URL(SITE).host,
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    })
  );
  return { response, calls };
}

describe("serveMcp's rate limit", () => {
  it("counts requests per connection", async () => {
    const { response, calls } = await listTools(liveGrant, true);
    expect(response.status).toBe(200);
    expect(calls[1][0]).toMatch(/^rpc\("consume_rate_limit"/);
    expect(calls[1][0]).toContain('"p_key":"mcp:grant:');
  });

  it("answers 429 over the limit, saying when to try again", async () => {
    const { response } = await listTools(liveGrant, false);
    expect(response.status).toBe(429);
    const wait = Number(response.headers.get("retry-after"));
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(300);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(await response.json()).toMatchObject({
      error: { message: expect.stringContaining("Too many requests") },
    });
  });

  it("still tells a revoked connection to sign in again", async () => {
    const { response } = await listTools({ data: null }, false);
    expect(response.status).toBe(401);
  });
});
