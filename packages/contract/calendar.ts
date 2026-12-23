import { z } from "zod";
import { defineContract } from "./operation";
import { rowId } from "./schemas";

// A mutation, because it makes the token the first time.
export const getCalendarFeed = defineContract({
  name: "calendar.feed",
  kind: "mutation",
  description:
    "Get the token for the user's own calendar feed of a club's meetings, creating one if needed. The feed is at /api/calendar/<token>.ics, and anyone with the token can read it. Members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({ token: z.string() }),
});

export const resetCalendarFeed = defineContract({
  name: "calendar.resetFeed",
  kind: "mutation",
  description:
    "Replace the token for the user's calendar feed of a club, so calendars using the old one stop updating. Members only.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({ token: z.string() }),
});
