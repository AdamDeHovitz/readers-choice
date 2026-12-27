import { z } from "zod";
import { rowId } from "./schemas";

/**
 * What a push notification carries besides its text: enough for the app to
 * open the right screen, and no more, since it passes through Expo and Apple.
 * Installed apps read this, so only ever add optional fields.
 */
export const pushData = z.object({
  /** A NotificationKind, perhaps one newer than the app. */
  kind: z.string(),
  bookClubId: rowId,
  meetingId: rowId.optional(),
});
export type PushData = z.output<typeof pushData>;
