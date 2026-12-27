import { z } from "zod";
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
} from "@readers-choice/core/notifications";
import { keys } from "./keys";
import { defineContract } from "./operation";

/** The app's push notifications: which phone to reach, and what about. */

const category = z.enum(NOTIFICATION_CATEGORIES.map((each) => each.category));

export const registerPushDevice = defineContract({
  name: "notifications.registerDevice",
  kind: "mutation",
  description:
    "Send the user's notifications to the phone this app session is on, until it signs out. The app calls it each time it opens. Only for the mobile app.",
  input: z.object({
    /** From Expo's getExpoPushTokenAsync. */
    pushToken: z
      .string()
      .max(200)
      .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, "Not an Expo push token"),
    /**
     * The phone's own, e.g. "America/New_York", for dates in messages. One
     * the server doesn't know counts as none, so it never blocks registering.
     */
    timeZone: z.string().nullish(),
  }),
  output: z.void(),
});

export const getNotificationPreferences = defineContract({
  name: "notifications.preferences",
  kind: "query",
  description: "Which notifications the user gets on their phone.",
  input: z.object({}),
  output: z.object({
    enabled: z.object({
      newMeetings: z.boolean(),
      nominations: z.boolean(),
      voting: z.boolean(),
      bookPicked: z.boolean(),
      meetingReminders: z.boolean(),
      joinApproved: z.boolean(),
      clubAdmin: z.boolean(),
    } satisfies Record<NotificationCategory, z.ZodBoolean>),
  }),
  cacheKey: () => keys.notificationPreferences(),
});

export const setNotificationPreference = defineContract({
  name: "notifications.setPreference",
  kind: "mutation",
  description: "Turn one category of notifications on or off for the user.",
  input: z.object({ category, enabled: z.boolean() }),
  output: z.void(),
});
