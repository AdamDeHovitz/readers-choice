import { describe, expect, it } from "vitest";
import { dueReminders, type ReminderMeeting } from "./reminders";

// Nominations close Sunday noon, voting Wednesday noon, and the club meets
// Friday January 15 at 7 PM in New York.
const meeting: ReminderMeeting = {
  createdAt: "2026-12-20T12:00:00Z",
  nominationDeadline: "2027-01-03T12:00:00Z",
  votingDeadline: "2027-01-06T12:00:00Z",
  meetingDate: "2027-01-16T00:00:00Z",
  isFinalized: false,
};
const NEW_YORK = "America/New_York";
const at = (
  now: string,
  changes: Partial<ReminderMeeting> = {},
  zone: string | null = NEW_YORK
) =>
  dueReminders({ ...meeting, ...changes }, zone, new Date(now)).map(
    (due) => due.kind
  );

describe("deadlines", () => {
  it.each([
    ["2027-01-02T11:59:00Z", []],
    ["2027-01-02T12:00:00Z", ["nominationsClosingDay"]],
    ["2027-01-02T14:59:00Z", ["nominationsClosingDay"]],
    ["2027-01-02T15:00:00Z", []],
    ["2027-01-03T11:00:00Z", ["nominationsClosingHour"]],
    ["2027-01-03T11:30:00Z", []],
    ["2027-01-03T12:00:01Z", ["votingOpen"]],
    ["2027-01-03T18:00:00Z", []],
    ["2027-01-05T12:00:00Z", ["votingClosingDay"]],
    ["2027-01-06T11:05:00Z", ["votingClosingHour"]],
    ["2027-01-06T12:05:00Z", ["votingClosed"]],
    ["2027-01-07T12:05:00Z", []],
  ])("at %s: %j", (now, kinds) => expect(at(now)).toEqual(kinds));

  it("is about the deadline, so moving it makes a new reminder", () => {
    const now = new Date("2027-01-02T12:00:00Z");
    expect(dueReminders(meeting, null, now)).toEqual([
      { kind: "nominationsClosingDay", target: meeting.nominationDeadline },
    ]);
  });

  it("skips the day before when the stage opened less than a day before", () => {
    const createdAt = "2027-01-02T12:30:00Z";
    expect(at("2027-01-02T12:35:00Z", { createdAt })).toEqual([]);
    expect(at("2027-01-03T11:05:00Z", { createdAt })).toEqual([
      "nominationsClosingHour",
    ]);
    const votingDeadline = "2027-01-04T11:00:00Z";
    expect(at("2027-01-03T12:05:00Z", { votingDeadline })).toEqual([
      "votingOpen",
    ]);
  });

  it("doesn't say voting is open once it has closed", () => {
    const votingDeadline = "2027-01-03T13:00:00Z";
    expect(at("2027-01-03T13:05:00Z", { votingDeadline })).toEqual([
      "votingClosed",
    ]);
  });

  it("needs a deadline", () => {
    const none = { nominationDeadline: null, votingDeadline: null };
    for (const now of ["2027-01-02T12:00:00Z", "2027-01-06T12:05:00Z"]) {
      expect(at(now, none)).toEqual([]);
    }
    expect(at("2027-01-03T12:05:00Z", { votingDeadline: null })).toEqual([
      "votingOpen",
    ]);
  });

  it("stops once there's a book", () => {
    expect(at("2027-01-05T12:00:00Z", { isFinalized: true })).toEqual([]);
  });
});

describe("the meeting", () => {
  it.each([
    // 6 PM in New York is 23:00 UTC in winter.
    ["2027-01-08T22:59:00Z", NEW_YORK, []],
    ["2027-01-08T23:00:00Z", NEW_YORK, ["meetingWeek"]],
    ["2027-01-14T23:00:00Z", NEW_YORK, ["meetingTomorrow"]],
    ["2027-01-15T04:00:00Z", NEW_YORK, []],
    // In Paris the meeting is at 1 AM on the 16th.
    ["2027-01-14T23:00:00Z", "Europe/Paris", []],
    ["2027-01-15T17:00:00Z", "Europe/Paris", ["meetingTomorrow"]],
    // Without a zone: exactly a week and a day before.
    ["2027-01-09T00:00:00Z", null, ["meetingWeek"]],
    ["2027-01-15T00:00:00Z", null, ["meetingTomorrow"]],
  ])("at %s in %s: %j", (now, zone, kinds) =>
    expect(at(now, { isFinalized: true }, zone)).toEqual(kinds)
  );

  it("keeps to 6 PM across a clock change", () => {
    // Clocks went forward on March 14, between the reminder and the meeting.
    const changes = { isFinalized: true, meetingDate: "2027-03-15T23:00:00Z" };
    expect(at("2027-03-08T22:59:00Z", changes)).toEqual([]);
    expect(at("2027-03-08T23:00:00Z", changes)).toEqual(["meetingWeek"]);
    expect(at("2027-03-14T21:59:00Z", changes)).toEqual([]);
    expect(at("2027-03-14T22:00:00Z", changes)).toEqual(["meetingTomorrow"]);
  });

  it("skips the week for one set less than a week ahead", () => {
    // The evening of the 8th is still to come, but the meeting is 6 days off.
    const meetingDate = "2027-01-15T15:00:00Z";
    const createdAt = "2027-01-08T16:00:00Z";
    const changes = { isFinalized: true, meetingDate, createdAt };
    expect(at("2027-01-08T23:05:00Z", changes)).toEqual([]);
    expect(at("2027-01-14T23:05:00Z", changes)).toEqual(["meetingTomorrow"]);
  });

  it("says nothing about one that was set after the evening before", () => {
    const createdAt = "2027-01-14T23:30:00Z";
    expect(at("2027-01-14T23:35:00Z", { createdAt })).toEqual([]);
  });
});
