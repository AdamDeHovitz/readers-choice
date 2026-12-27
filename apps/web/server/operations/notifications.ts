import "server-only";
import { keys } from "@readers-choice/contract/keys";
import * as contract from "@readers-choice/contract/notifications";
import { isTimeZone } from "@readers-choice/core/notifications";
import { UserError } from "@readers-choice/core/user-error";
import * as devices from "../notifications/devices";
import { implement } from "../operation";

// Only ever the viewer's own phone and settings: the input names nobody.

export const registerPushDevice = implement(
  contract.registerPushDevice,
  "Failed to turn on notifications",
  async (ctx, { pushToken, timeZone }) => {
    if (!ctx.mobileSessionId) {
      throw new UserError("Only the mobile app gets notifications");
    }
    await devices.registerDevice(
      ctx.db,
      { userId: ctx.userId, sessionId: ctx.mobileSessionId },
      {
        token: pushToken,
        timeZone: timeZone && isTimeZone(timeZone) ? timeZone : null,
      }
    );
  }
);

export const getNotificationPreferences = implement(
  contract.getNotificationPreferences,
  "Failed to load your notification settings",
  async (ctx) => ({
    enabled: await devices.getPreferences(ctx.db, ctx.userId),
  })
);

export const setNotificationPreference = implement(
  contract.setNotificationPreference,
  "Failed to save your notification settings",
  async (ctx, { category, enabled }) => {
    await devices.setPreference(ctx.db, ctx.userId, category, enabled);
    ctx.invalidate(keys.notificationPreferences());
  }
);
