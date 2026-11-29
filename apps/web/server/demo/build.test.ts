import { describe, expect, it } from "vitest";
import {
  validateRankedBallot,
  validateYearRankings,
} from "@readers-choice/core/ballot-validation";
import { getMeetingPhase } from "@readers-choice/core/meeting-schedule";
import { isRowId } from "@readers-choice/core/row-id";
import { buildDemoClub, type DemoClubData } from "./build";
import { demoCatalog, PAST_MEETINGS } from "./catalog";
import { DEMO_CLUB_ID, DEMO_VISITOR_ID } from "./ids";

/** One date in every month over two years, at awkward times of day. */
const DATES = Array.from(
  { length: 24 },
  (_, i) => new Date(Date.UTC(2026, i, 1 + ((i * 11) % 28), (i * 7) % 24, 45))
);

function phases(data: DemoClubData, now: Date) {
  return data.meetings.map((m) =>
    getMeetingPhase(
      {
        isFinalized: m.is_finalized,
        nominationDeadline: m.nomination_deadline,
        votingDeadline: m.voting_deadline,
      },
      now
    )
  );
}

function meetingInPhase(data: DemoClubData, now: Date, phase: string) {
  const index = phases(data, now).indexOf(phase as never);
  return data.meetings[index];
}

describe("buildDemoClub", () => {
  it.each(DATES)(
    "always has a year of finalized meetings, one voting, one nominating (%s)",
    (now) => {
      const data = buildDemoClub(demoCatalog, now);
      const counts = Object.groupBy(phases(data, now), (p) => p);
      expect(counts.finalized).toHaveLength(PAST_MEETINGS);
      expect(counts.voting).toHaveLength(1);
      expect(counts.nominating).toHaveLength(1);
      expect(counts.awaiting_finalization).toBeUndefined();
      // Past meetings are in the past, open ones ahead.
      for (const m of data.meetings) {
        const past = new Date(m.meeting_date) < now;
        expect(past).toBe(m.is_finalized);
      }
    }
  );

  it("gives the same rows for the same day", () => {
    const morning = new Date("2026-11-29T01:00:00Z");
    const evening = new Date("2026-11-29T22:00:00Z");
    expect(buildDemoClub(demoCatalog, evening)).toEqual(
      buildDemoClub(demoCatalog, morning)
    );
  });

  it.each(DATES)("only references rows it creates (%s)", (now) => {
    const data = buildDemoClub(demoCatalog, now);
    const ids = (rows: { id: string }[]) => {
      const set = new Set(rows.map((r) => r.id));
      expect(set.size).toBe(rows.length);
      for (const id of set) expect(isRowId(id)).toBe(true);
      return set;
    };
    const users = ids(data.users);
    const books = ids(data.books);
    const themes = ids(data.themes);
    const meetings = ids(data.meetings);
    const options = ids(data.book_options);
    const members = new Set(data.members.map((m) => m.user_id));

    expect(isRowId(DEMO_CLUB_ID)).toBe(true);
    expect(members).toEqual(users);
    expect(users.has(data.club.created_by)).toBe(true);
    for (const t of data.themes) expect(users.has(t.submitted_by)).toBe(true);
    for (const v of data.theme_votes) {
      expect(themes.has(v.theme_id)).toBe(true);
      expect(users.has(v.user_id)).toBe(true);
    }
    for (const m of data.meetings) {
      expect(themes.has(m.theme_id)).toBe(true);
      if (m.selected_book_id) expect(books.has(m.selected_book_id)).toBe(true);
    }
    for (const o of data.book_options) {
      expect(meetings.has(o.meeting_id)).toBe(true);
      expect(books.has(o.book_id)).toBe(true);
      expect(users.has(o.added_by)).toBe(true);
    }
    for (const v of data.votes)
      expect(options.has(v.book_option_id)).toBe(true);
    for (const v of data.ranked_votes) {
      expect(options.has(v.book_option_id)).toBe(true);
    }
    for (const r of data.personal_rankings) {
      expect(books.has(r.book_id)).toBe(true);
      expect(users.has(r.user_id)).toBe(true);
    }
  });

  it.each(DATES)(
    "picks a nominated book for every finalized meeting (%s)",
    (now) => {
      const data = buildDemoClub(demoCatalog, now);
      for (const m of data.meetings) {
        const nominated = data.book_options
          .filter((o) => o.meeting_id === m.id)
          .map((o) => o.book_id);
        if (m.is_finalized) expect(nominated).toContain(m.selected_book_id);
        else expect(m.selected_book_id).toBeNull();
      }
    }
  );

  it.each(DATES)("writes ballots the app would accept (%s)", (now) => {
    const data = buildDemoClub(demoCatalog, now);
    const ballots = Object.groupBy(
      data.ranked_votes,
      (v) => `${v.meeting_id}:${v.user_id}`
    );
    for (const ballot of Object.values(ballots)) {
      const options = new Set(
        data.book_options
          .filter((o) => o.meeting_id === ballot![0].meeting_id)
          .map((o) => o.id)
      );
      const rankings = ballot!.map((v) => ({
        bookOptionId: v.book_option_id,
        rank: v.rank,
      }));
      expect(validateRankedBallot(rankings, options)).toEqual({ ok: true });
    }
    // Each voter is in one pool, matching their saved preference.
    for (const p of data.voting_preferences) {
      const options = new Set(
        data.book_options
          .filter((o) => o.meeting_id === p.meeting_id)
          .map((o) => o.id)
      );
      const approvals = data.votes.filter(
        (v) => v.user_id === p.user_id && options.has(v.book_option_id)
      );
      const ranks = ballots[`${p.meeting_id}:${p.user_id}`] ?? [];
      expect(approvals.length > 0).toBe(p.voting_method === "approval");
      expect(ranks.length > 0).toBe(p.voting_method === "ranked");
    }
  });

  it.each(DATES)(
    "ranks each year's picks the way the app saves them (%s)",
    (now) => {
      const data = buildDemoClub(demoCatalog, now);
      const picksByYear = Object.groupBy(
        data.meetings.filter((m) => m.is_finalized),
        (m) => new Date(m.meeting_date).getUTCFullYear()
      );
      const rankings = Object.groupBy(
        data.personal_rankings,
        (r) => `${r.user_id}:${r.year}`
      );
      for (const [year, picks] of Object.entries(picksByYear)) {
        const yearBookIds = new Set(picks!.map((m) => m.selected_book_id!));
        for (const user of data.users) {
          const rows = rankings[`${user.id}:${Number(year)}`] ?? [];
          const ranked = rows.flatMap((r) =>
            r.rank === null ? [] : [{ bookId: r.book_id, rank: r.rank }]
          );
          const unread = rows.flatMap((r) =>
            r.rank === null ? [r.book_id] : []
          );
          expect(validateYearRankings(ranked, unread, yearBookIds)).toEqual({
            ok: true,
          });
          expect(rows).toHaveLength(yearBookIds.size);
        }
      }
    }
  );

  it("leaves the visitor something to do", () => {
    const now = DATES[0];
    const data = buildDemoClub(demoCatalog, now);
    const voting = meetingInPhase(data, now, "voting");
    const nominating = meetingInPhase(data, now, "nominating");

    expect(
      data.voting_preferences.filter((p) => p.meeting_id === voting.id)
    ).not.toHaveLength(0);
    expect(
      data.voting_preferences.some(
        (p) => p.meeting_id === voting.id && p.user_id === DEMO_VISITOR_ID
      )
    ).toBe(false);
    expect(
      data.book_options.filter((o) => o.meeting_id === nominating.id)
    ).toHaveLength(2);
    expect(data.book_options.some((o) => o.added_by === DEMO_VISITOR_ID)).toBe(
      false
    );
    expect(
      data.members.find((m) => m.user_id === DEMO_VISITOR_ID)?.is_admin
    ).toBe(true);
  });

  it("moves each meeting one step along when the month turns", () => {
    const november = new Date("2026-11-20T12:00:00Z");
    const december = new Date("2026-12-20T12:00:00Z");
    const before = buildDemoClub(demoCatalog, november);
    const after = buildDemoClub(demoCatalog, december);

    const votedOn = meetingInPhase(before, november, "voting");
    const nominated = meetingInPhase(before, november, "nominating");
    const latestPick = after.meetings.filter((m) => m.is_finalized).at(-1)!;

    expect(latestPick.id).toBe(votedOn.id);
    expect(meetingInPhase(after, december, "voting").id).toBe(nominated.id);
    // Votes cast last month still count.
    for (const vote of before.votes.filter((v) =>
      before.book_options.some(
        (o) => o.id === v.book_option_id && o.meeting_id === votedOn.id
      )
    )) {
      expect(after.votes).toContainEqual(vote);
    }
  });
});
