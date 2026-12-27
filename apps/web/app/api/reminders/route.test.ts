import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkReceipts } from "@/server/notifications/receipts";
import { sendDueReminders } from "@/server/notifications/reminders";
import { POST } from "./route";

vi.mock("@/server/db", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/server/notifications/receipts", () => ({ checkReceipts: vi.fn() }));
vi.mock("@/server/notifications/reminders", () => ({
  sendDueReminders: vi.fn(),
}));

const post = async (authorization?: string) => {
  const response = await POST(
    new Request("http://localhost/api/reminders", {
      method: "POST",
      headers: authorization ? { authorization } : {},
    })
  );
  return [response.status, await response.json()];
};

beforeEach(() => {
  vi.stubEnv("REMINDERS_SECRET", "secret");
  vi.mocked(sendDueReminders)
    .mockReset()
    .mockResolvedValue({ sent: 3, failed: 0 });
  vi.mocked(checkReceipts).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it("runs only for the job that knows the secret", async () => {
  expect(await post()).toEqual([401, { ok: false }]);
  expect(await post("Bearer wrong")).toEqual([401, { ok: false }]);
  vi.stubEnv("REMINDERS_SECRET", "");
  expect(await post("Bearer ")).toEqual([401, { ok: false }]);
  expect(sendDueReminders).not.toHaveBeenCalled();
});

it("says how it went", async () => {
  expect(await post("Bearer secret")).toEqual([
    200,
    { ok: true, sent: 3, failed: 0 },
  ]);
  vi.mocked(checkReceipts).mockRejectedValue(new Error("Expo is down"));
  expect(await post("Bearer secret")).toEqual([
    500,
    { ok: false, sent: 3, failed: 0 },
  ]);
});
