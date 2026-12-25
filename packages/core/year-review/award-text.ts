/** Wording for the numbers in an award's result. */

import { count } from "../plural";
import type { MeetingStats } from "./stats";

export function month(m: MeetingStats): string {
  return new Date(m.meeting.meetingDate).toLocaleDateString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
}

/** "Aug 1": tells apart two meetings in the same month. */
export function monthDay(m: MeetingStats): string {
  return new Date(m.meeting.meetingDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export function signed(r: number): string {
  return r.toFixed(2);
}

export function ordinal(n: number): string {
  const suffix =
    n % 100 >= 11 && n % 100 <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ??
        "th");
  return `${n}${suffix}`;
}

export function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 90) return count(minutes, "minute");
  const hours = Math.round(ms / 3_600_000);
  if (hours < 48) return count(hours, "hour");
  return count(Math.round(ms / 86_400_000), "day");
}
