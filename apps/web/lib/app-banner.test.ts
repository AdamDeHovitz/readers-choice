import { describe, expect, it } from "vitest";
import eas from "../../mobile/eas.json";
import { inviteCodeFrom } from "@readers-choice/core/invite-code";
import { appBanner } from "./app-banner";

describe("appBanner", () => {
  it("offers the app we submit to the App Store", () => {
    expect(appBanner()).toEqual({ appId: eas.submit.production.ios.ascAppId });
  });

  it("opens an invite with a link the app can read", () => {
    const { appArgument } = appBanner("/join/ab12cd34");
    expect(appArgument).toBe("readerschoice://join/ab12cd34");
    expect(inviteCodeFrom(String(appArgument))).toBe("ab12cd34");
  });

  it("leaves out anything that isn't an invite", () => {
    for (const link of ["/dashboard", "/join/no%20good", '/join/a", x=1']) {
      expect(appBanner(link)).not.toHaveProperty("appArgument");
    }
  });
});
