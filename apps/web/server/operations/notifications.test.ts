import { describe, expect, it } from "vitest";
import { fakeDb } from "@/test/fake-db";
import { executeOperation } from "../operation";
import type { Viewer } from "../viewer";
import * as notifications from "./notifications";

const SESSION = "55555555-0000-4000-8000-000000000001";
const device = {
  pushToken: "ExponentPushToken[abc]",
  timeZone: "America/New_York",
};

function viewerWith(
  results: Parameters<typeof fakeDb>[0],
  mobileSessionId?: string
) {
  const fake = fakeDb(results);
  const viewer: Viewer = {
    userId: "me",
    name: "Me",
    db: fake.db,
    mobileSessionId,
  };
  return { viewer, ...fake };
}

describe("registerPushDevice", () => {
  const register = (viewer: Viewer, input: object = device) =>
    executeOperation(notifications.registerPushDevice, viewer, input);

  it("ties the phone to the session the request came from", async () => {
    const { viewer, calls } = viewerWith([{}], SESSION);
    expect((await register(viewer)).result.success).toBe(true);
    expect(calls).toEqual([
      [
        `rpc("register_push_device", ${JSON.stringify({
          p_session_id: SESSION,
          p_user_id: "me",
          p_token: device.pushToken,
          p_time_zone: device.timeZone,
        })})`,
      ],
    ]);
  });

  it("refuses the website, which has no phone", async () => {
    const { viewer, calls } = viewerWith([]);
    expect((await register(viewer)).result).toMatchObject({ code: "refused" });
    expect(calls).toHaveLength(0);
  });

  it("explains a session that just ended", async () => {
    const { viewer } = viewerWith(
      [{ error: { message: "session_ended" } }],
      SESSION
    );
    expect((await register(viewer)).result).toMatchObject({
      code: "refused",
      error: "Your session has ended. Please sign in again.",
    });
  });

  it("rejects anything but an Expo token", async () => {
    const { viewer, calls } = viewerWith([], SESSION);
    const input = { ...device, pushToken: "https://example.test" };
    expect((await register(viewer, input)).result).toMatchObject({
      code: "invalid_input",
    });
    expect(calls).toHaveLength(0);
  });

  it.each(["Mars/Olympus_Mons", "", null, undefined])(
    "registers without a time zone when it's %j",
    async (timeZone) => {
      const { viewer, calls } = viewerWith([{}], SESSION);
      const { result } = await register(viewer, { ...device, timeZone });
      expect(result.success).toBe(true);
      expect(calls[0][0]).toContain(device.pushToken);
      expect(calls[0][0]).not.toContain("p_time_zone");
    }
  );
});

describe("preferences", () => {
  it("are on unless turned off", async () => {
    const { viewer } = viewerWith([{ data: [{ category: "bookPicked" }] }]);
    const { result } = await executeOperation(
      notifications.getNotificationPreferences,
      viewer,
      {}
    );
    expect(result).toEqual({
      success: true,
      data: {
        enabled: {
          newMeetings: true,
          nominations: true,
          voting: true,
          bookPicked: false,
          meetingReminders: true,
          joinApproved: true,
          clubAdmin: true,
        },
      },
    });
  });

  it.each([
    [false, 'upsert({"user_id":"me","category":"bookPicked"}'],
    [true, "delete()"],
  ])("set to %s, change only the viewer's own", async (enabled, write) => {
    const { viewer, calls } = viewerWith([{}]);
    const outcome = await executeOperation(
      notifications.setNotificationPreference,
      viewer,
      { category: "bookPicked", enabled }
    );
    expect(outcome).toEqual({
      result: { success: true, data: undefined },
      invalidated: [["me", "notifications"]],
    });
    const chain = calls[0].join(" ");
    expect(chain).toContain(write);
    if (enabled) {
      expect(chain).toContain(
        'eq("user_id", "me") eq("category", "bookPicked")'
      );
    }
  });
});
