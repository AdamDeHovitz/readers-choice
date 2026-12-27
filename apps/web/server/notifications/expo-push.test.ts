import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchReceipts, sendPushMessages, type PushMessage } from "./expo-push";

vi.mock("timers/promises", () => ({ setTimeout: vi.fn(async () => {}) }));

const URL = "http://expo.test/push/send";
const messages = (count: number): PushMessage[] =>
  Array.from({ length: count }, (_, i) => ({
    to: `ExponentPushToken[${i}]`,
    title: "Seed Club",
    body: "Hello",
    data: { kind: "bookPicked", bookClubId: "c1" },
  }));

const fetchMock = vi.fn<typeof fetch>();
const sent = () =>
  fetchMock.mock.calls.map(
    ([, init]) => JSON.parse(init!.body as string) as PushMessage[]
  );
/** Answer with a ticket per message; `errors` by position. */
const tickets =
  (errors: Record<number, string> = {}) =>
  async (_: unknown, init?: RequestInit) =>
    Response.json({
      data: (JSON.parse(init!.body as string) as PushMessage[]).map((_m, i) =>
        errors[i]
          ? { status: "error", message: "No", details: { error: errors[i] } }
          : { status: "ok", id: String(i) }
      ),
    });

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(tickets());
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("EXPO_PUSH_URL", URL);
  vi.spyOn(console, "error")
    .mockReset()
    .mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("sendPushMessages", () => {
  it("sends at most 100 at a time", async () => {
    await sendPushMessages(messages(250));
    expect(sent().map((batch) => batch.length)).toEqual([100, 100, 50]);
  });

  it("returns the tokens of deleted apps, and logs other refusals", async () => {
    fetchMock.mockImplementation(
      tickets({ 1: "DeviceNotRegistered", 2: "MessageTooBig" })
    );
    expect(await sendPushMessages(messages(3))).toEqual({
      deadTokens: ["ExponentPushToken[1]"],
      tickets: [{ id: "0", token: "ExponentPushToken[0]" }],
    });
    expect(console.error).toHaveBeenCalledOnce();
  });

  it.each([429, 503])("tries again after a %i", async (status) => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status }));
    await sendPushMessages(messages(1));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ["Expo stays down", 503, 4],
    ["Expo refuses the request", 400, 1],
  ])("gives up when %s, without throwing", async (_, status, attempts) => {
    fetchMock.mockImplementation(async () => new Response(null, { status }));
    expect(await sendPushMessages(messages(1))).toEqual({
      deadTokens: [],
      tickets: [],
    });
    expect(fetchMock).toHaveBeenCalledTimes(attempts);
    expect(console.error).toHaveBeenCalledOnce();
  });

  describe("when one token is another project's", () => {
    const refusal = (project: string) => async () =>
      Response.json(
        {
          errors: [
            {
              code: "PUSH_TOO_MANY_EXPERIENCE_IDS",
              message: "All push notification messages must be for one project",
              details: {
                [project]: ["ExponentPushToken[0]", "ExponentPushToken[2]"],
                "@someone/else": ["ExponentPushToken[1]"],
              },
            },
          ],
        },
        { status: 400 }
      );

    it("forgets it and sends the rest", async () => {
      fetchMock.mockImplementationOnce(refusal("@adehovitz/readers-choice"));
      expect(await sendPushMessages(messages(3))).toMatchObject({
        deadTokens: ["ExponentPushToken[1]"],
        tickets: [
          { token: "ExponentPushToken[0]" },
          { token: "ExponentPushToken[2]" },
        ],
      });
      expect(sent()[1].map((message) => message.to)).toEqual([
        "ExponentPushToken[0]",
        "ExponentPushToken[2]",
      ]);
    });

    it("forgets nothing if our own project isn't in the answer", async () => {
      fetchMock.mockImplementation(refusal("@renamed/readers-choice"));
      expect(await sendPushMessages(messages(3))).toEqual({
        deadTokens: [],
        tickets: [],
      });
      expect(fetchMock).toHaveBeenCalledOnce();
    });
  });

  it("doesn't resend a request that got no answer, but sends the rest", async () => {
    fetchMock.mockRejectedValueOnce(new Error("timed out"));
    await sendPushMessages(messages(150));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reaches real phones only from production", async () => {
    vi.stubEnv("EXPO_PUSH_URL", "");
    vi.stubEnv("VERCEL_ENV", "preview");
    await sendPushMessages(messages(1));
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubEnv("VERCEL_ENV", "production");
    await sendPushMessages(messages(1));
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://exp.host/--/api/v2/push/send"
    );
  });
});

describe("fetchReceipts", () => {
  const tickets = ["a", "b", "c", "d"].map((id) => ({ id, token: `t-${id}` }));

  it("says which phones are gone, and which ids Expo had an answer for", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        data: {
          a: { status: "ok" },
          b: { status: "error", details: { error: "DeviceNotRegistered" } },
          c: { status: "error", details: { error: "MessageRateExceeded" } },
        },
      })
    );
    expect(await fetchReceipts(tickets)).toEqual({
      answered: ["a", "b", "c"],
      deadTokens: ["t-b"],
    });
    expect(fetchMock.mock.calls[0]).toEqual([
      "http://expo.test/push/getReceipts",
      expect.objectContaining({ body: '{"ids":["a","b","c","d"]}' }),
    ]);
    expect(console.error).toHaveBeenCalledOnce();
  });

  it("throws if Expo refuses, so they're asked about again", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 400 }));
    await expect(fetchReceipts(tickets)).rejects.toThrow("400");
  });
});
