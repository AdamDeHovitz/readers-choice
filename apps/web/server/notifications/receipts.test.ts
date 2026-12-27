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

const expire = [
  'from("push_receipts")',
  "delete()",
  'lt("sent_at", "2026-12-31T12:00:00.000Z")',
];

it("forgets phones that are gone, and the receipts it has read", async () => {
  vi.mocked(fetchReceipts).mockResolvedValue({
    answered: ["r1"],
    deadTokens: ["t1"],
  });
  const { db, calls } = fakeDb([{}, { data: tickets }, {}, {}]);
  await checkReceipts(db, now);
  expect(calls[0]).toEqual(expire);
  expect(calls[1]).toContain('lt("sent_at", "2027-01-01T11:45:00.000Z")');
  expect(calls.slice(2)).toEqual([
    ['from("push_devices")', "delete()", 'in("token", ["t1"])'],
    ['from("push_receipts")', "delete()", 'in("id", ["r1"])'],
  ]);
});

it("drops receipts Expo no longer has, even while Expo refuses", async () => {
  vi.mocked(fetchReceipts).mockRejectedValue(new Error("Expo answered 400"));
  const { db, calls } = fakeDb([{}, { data: tickets }]);
  await expect(checkReceipts(db, now)).rejects.toThrow("400");
  expect(calls[0]).toEqual(expire);
});

it("deletes in batches, to keep each URL short", async () => {
  const many = Array.from({ length: 250 }, (_, i) => `x${i}`);
  vi.mocked(fetchReceipts).mockResolvedValue({
    answered: many,
    deadTokens: many,
  });
  const { db, calls } = fakeDb([
    {},
    { data: tickets },
    ...many.map(() => ({})),
  ]);
  await checkReceipts(db, now);
  const sizes = calls.slice(2).map(([, , ids]) => ids.match(/"x\d+"/g)?.length);
  expect(sizes).toEqual([100, 100, 50, 100, 100, 50]);
});

it("doesn't call Expo when nothing is waiting", async () => {
  await checkReceipts(fakeDb([{}, { data: [] }]).db, now);
  expect(fetchReceipts).not.toHaveBeenCalled();
});
