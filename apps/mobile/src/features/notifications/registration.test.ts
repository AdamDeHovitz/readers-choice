import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PermissionState } from "./push.types";
import { createPushRegistration } from "./registration";

const TOKEN = "ExponentPushToken[abc]";

function setUp(permission: PermissionState = "granted") {
  let status: "signedIn" | "signedOut" = "signedIn";
  let listener = () => {};
  const call = vi.fn(async (_contract: unknown, _input: unknown) => ({
    success: true,
  }));
  const push = {
    getPermission: vi.fn(async () => permission),
    getPushToken: vi.fn(async () => TOKEN),
    stopPushes: vi.fn(async () => {}),
  };
  const zone: { current?: string } = { current: "America/New_York" };
  const registration = createPushRegistration(
    {
      call,
      getState: () => ({ status }),
      subscribe: (next: () => void) => {
        listener = next;
        return () => {};
      },
    } as never,
    push,
    () => zone.current
  );
  const become = (next: typeof status) => {
    status = next;
    listener();
  };
  return { registration, call, push, zone, become };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("sync", () => {
  it("sends the time zone each time, but fetches the token once", async () => {
    const { registration, call, push, zone } = setUp();
    await registration.sync();
    zone.current = "Europe/Paris";
    await registration.sync();
    zone.current = undefined;
    await registration.sync();
    expect(call.mock.calls.map(([, input]) => input)).toEqual([
      { pushToken: TOKEN, timeZone: "America/New_York" },
      { pushToken: TOKEN, timeZone: "Europe/Paris" },
      { pushToken: TOKEN, timeZone: null },
    ]);
    expect(push.getPushToken).toHaveBeenCalledOnce();
  });

  it("sends nothing if the reader signs out meanwhile", async () => {
    const { registration, call, push, become } = setUp();
    push.getPushToken.mockImplementationOnce(async () => {
      become("signedOut");
      return TOKEN;
    });
    await registration.sync();
    expect(call).not.toHaveBeenCalled();
  });

  it.each(["denied", "undetermined"] as const)(
    "does nothing while permission is %s",
    async (permission) => {
      const { registration, call, push } = setUp(permission);
      await registration.sync();
      expect(push.getPushToken).not.toHaveBeenCalled();
      expect(call).not.toHaveBeenCalled();
    }
  );

  it("tries again after a failure", async () => {
    const { registration, call, push } = setUp();
    push.getPushToken.mockRejectedValueOnce(new Error("offline"));
    await registration.sync();
    expect(call).not.toHaveBeenCalled();
    call.mockResolvedValueOnce({ success: false });
    await registration.sync();
    await registration.sync();
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("registers the next account while the last one's is still going", async () => {
    const { registration, call, become } = setUp();
    let answer = () => {};
    call.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = () => resolve({ success: true });
        })
    );
    const first = registration.sync();
    await vi.waitFor(() => expect(call).toHaveBeenCalledOnce());
    become("signedOut");
    become("signedIn");
    const second = registration.sync();
    answer();
    await Promise.all([first, second]);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("finishes stopping before it registers again", async () => {
    const { registration, push, become } = setUp();
    let stopped = () => {};
    push.stopPushes.mockImplementationOnce(
      () => new Promise<void>((resolve) => (stopped = resolve))
    );
    become("signedOut");
    become("signedIn");
    const sync = registration.sync();
    await Promise.resolve();
    expect(push.getPushToken).not.toHaveBeenCalled();
    stopped();
    await sync;
    expect(push.getPushToken).toHaveBeenCalledOnce();
  });

  it("stops on sign-out, and registers for the next session", async () => {
    const { registration, call, push, become } = setUp();
    await registration.sync();
    become("signedOut");
    expect(push.stopPushes).toHaveBeenCalledOnce();
    become("signedIn");
    await registration.sync();
    expect(push.getPushToken).toHaveBeenCalledTimes(2);
    expect(call).toHaveBeenCalledTimes(2);
  });
});
