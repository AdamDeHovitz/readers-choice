import { beforeEach, expect, it, vi } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { sendPushMessages } from "./expo-push";
import { notifyAfterResponse } from "./index";

const work = vi.hoisted(() => ({ tasks: [] as (() => Promise<void>)[] }));
vi.mock("next/server", () => ({
  after: (task: () => Promise<void>) => work.tasks.push(task),
}));
vi.mock("./expo-push", () => ({ sendPushMessages: vi.fn() }));

const club = {
  data: {
    name: "Seed Club",
    is_demo: false,
    members: [{ user_id: "bob", is_admin: false }],
  },
};
const approved = {
  kind: "joinApproved" as const,
  bookClubId: "c1",
  userIds: ["bob"],
};

beforeEach(() => {
  work.tasks = [];
  vi.mocked(sendPushMessages)
    .mockReset()
    .mockResolvedValue({ deadTokens: [], tickets: [] });
  vi.spyOn(console, "error")
    .mockReset()
    .mockImplementation(() => {});
});

it("waits for the response, then tells each phone and forgets dead ones", async () => {
  const { db, calls } = fakeDb([
    club,
    { data: [{ token: "t1", time_zone: "UTC" }] },
    {},
    {},
  ]);
  vi.mocked(sendPushMessages).mockResolvedValue({
    deadTokens: ["t1"],
    tickets: [{ id: "r2", token: "t2" }],
  });
  notifyAfterResponse({ db, userId: "alice" }, [approved]);
  expect(calls).toHaveLength(0);

  await work.tasks[0]();
  expect(calls[1][0]).toMatch(
    /push_recipients.*"p_user_ids":\["bob"\],"p_category":"joinApproved".*"p_actor_id":"alice"/
  );
  expect(sendPushMessages).toHaveBeenCalledWith([
    {
      to: "t1",
      title: "Seed Club",
      body: "You're in! Your request to join was approved.",
      data: { kind: "joinApproved", bookClubId: "c1" },
    },
  ]);
  expect(calls[2]).toEqual([
    'from("push_devices")',
    "delete()",
    'in("token", ["t1"])',
  ]);
  expect(calls[3]).toEqual([
    'from("push_receipts")',
    'insert([{"id":"r2","token":"t2"}])',
  ]);
});

it("logs a failure and carries on with the next", async () => {
  const { db } = fakeDb([
    { error: new Error("down") },
    club,
    { data: [{ token: "t1", time_zone: "UTC" }] },
  ]);
  notifyAfterResponse({ db, userId: "alice" }, [approved, approved]);
  await work.tasks[0]();
  expect(console.error).toHaveBeenCalledOnce();
  expect(sendPushMessages).toHaveBeenCalledOnce();
});
