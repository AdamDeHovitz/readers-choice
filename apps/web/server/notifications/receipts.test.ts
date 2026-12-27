import { beforeEach, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { fetchReceipts } from "./expo-push";
import { checkReceipts } from "./receipts";

vi.mock("./expo-push", () => ({
  fetchReceipts: vi.fn(),
  RECEIPTS_PER_REQUEST: 1000,
}));

const now = new Date("2027-01-01T12:00:00Z");
const tickets = [
  { id: "r1", token: "t1" },
  { id: "r2", token: "t2" },
];

beforeEach(() => {
  vi.mocked(fetchReceipts).mockReset();
});

it("forgets phones that are gone, and receipts it has read or never will", async () => {
  vi.mocked(fetchReceipts).mockResolvedValue({
    answered: ["r1"],
    deadTokens: ["t1"],
  });
  const { db, calls } = fakeDb([{ data: tickets }, {}, {}, {}]);
  await checkReceipts(db, now);
  expect(calls[0]).toContain('lt("sent_at", "2027-01-01T11:45:00.000Z")');
  expect(calls.slice(1)).toEqual([
    ['from("push_devices")', "delete()", 'in("token", ["t1"])'],
    [
      'from("push_receipts")',
      "delete()",
      'lt("sent_at", "2026-12-31T12:00:00.000Z")',
    ],
    ['from("push_receipts")', "delete()", 'in("id", ["r1"])'],
  ]);
});

it("doesn't call Expo when nothing is waiting", async () => {
  await checkReceipts(fakeDb([{ data: [] }]).db, now);
  expect(fetchReceipts).not.toHaveBeenCalled();
});
