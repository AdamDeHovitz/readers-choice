import type { Metadata } from "next";
import { inviteCodeFrom } from "@readers-choice/core/invite-code";

/** The iPhone app's App Store ID, also `ascAppId` in apps/mobile/eas.json. */
const APP_STORE_ID = "6852547996";

/**
 * Safari's Smart App Banner, which offers the iPhone app, or opens it if it's
 * installed. Pass the page's link, and a banner on an invite opens that
 * invite in the app. It uses the app's own scheme (`scheme` in
 * apps/mobile/app.config.ts), so the page needn't know its own origin.
 */
export function appBanner(link = ""): NonNullable<Metadata["itunes"]> {
  const code = inviteCodeFrom(link);
  return {
    appId: APP_STORE_ID,
    ...(code && { appArgument: `readerschoice://join/${code}` }),
  };
}
