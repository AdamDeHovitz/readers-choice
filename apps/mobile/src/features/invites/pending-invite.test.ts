import { afterEach, describe, expect, it, vi } from "vitest";
import { pendingInvite, routeForLink } from "./pending-invite";

afterEach(() => pendingInvite.clear());

describe("opening the app from a link", () => {
  it("keeps an invite's code and sends the reader to its join screen", () => {
    const listener = vi.fn();
    const unsubscribe = pendingInvite.subscribe(listener);
    expect(
      routeForLink("https://readers-choice.dehovitz.com/join/ab12cd34?x=1")
    ).toBe("/join/ab12cd34");
    expect(pendingInvite.get()).toBe("ab12cd34");
    expect(listener).toHaveBeenCalledOnce();

    pendingInvite.clear();
    expect(pendingInvite.get()).toBeNull();
    unsubscribe();
  });

  it("leaves every other link alone", () => {
    expect(routeForLink("/clubs/1")).toBe("/clubs/1");
    expect(pendingInvite.get()).toBeNull();
  });
});
