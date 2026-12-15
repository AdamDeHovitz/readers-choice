import "server-only";
import { z } from "zod";
import { buildMeetingBallots } from "@readers-choice/core/meeting-ballots";
import { isVotingClosed } from "@readers-choice/core/meeting-schedule";
import { getUtcYearRange } from "@readers-choice/core/utc-year";
import type {
  YearMeeting,
  YearPick,
  YearReviewInput,
} from "@readers-choice/core/year-review/stats";
import type { Db } from "./db";
import { throwIfDbError } from "./errors";
import { isVotingMethod, toTallyRules } from "./voting";

/** What admins chose for one award. */
const awardSettingsSchema = z.object({
  hidden: z.boolean().default(false),
  title: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
});
export type AwardSettings = z.output<typeof awardSettingsSchema>;

export const DEFAULT_AWARD_SETTINGS: AwardSettings = {
  hidden: false,
  title: null,
  note: null,
};

export interface YearReviewRow {
  publishedAt: string | null;
  awardSettings: Map<string, AwardSettings>;
}

/** The admins' choices for a club's year; defaults if they made none. */
export async function getYearReviewRow(
  db: Db,
  bookClubId: string,
  year: number
): Promise<YearReviewRow> {
  const { data, error } = await db
    .from("year_reviews")
    .select("published_at, award_settings")
    .eq("book_club_id", bookClubId)
    .eq("year", year)
    .maybeSingle();
  if (error) throw error;

  const awardSettings = new Map<string, AwardSettings>();
  const raw = data?.award_settings;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      // A malformed entry falls back to the defaults rather than failing.
      const parsed = awardSettingsSchema.safeParse(value);
      if (parsed.success) awardSettings.set(key, parsed.data);
    }
  }
  return { publishedAt: data?.published_at ?? null, awardSettings };
}

/** Change some of one award's settings; everything else is untouched. */
export async function setYearReviewAward(
  db: Db,
  bookClubId: string,
  year: number,
  awardKey: string,
  settings: Partial<AwardSettings>
): Promise<void> {
  const { error } = await db.rpc("set_year_review_award", {
    p_book_club_id: bookClubId,
    p_year: year,
    p_award_key: awardKey,
    p_settings: settings,
  });
  throwIfDbError(error);
}

export async function setYearReviewPublished(
  db: Db,
  bookClubId: string,
  year: number,
  publishedBy: string | null
): Promise<void> {
  const { error } = await db.from("year_reviews").upsert(
    {
      book_club_id: bookClubId,
      year,
      published_at: publishedBy ? new Date().toISOString() : null,
      published_by: publishedBy,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "book_club_id,year" }
  );
  throwIfDbError(error);
}

/**
 * Everything the awards read for a club's year (UTC): current members, the
 * year's meetings with their nominations and ballots, and year rankings.
 * Meetings still taking votes are left out, so the review never reveals
 * anything about a vote in progress. Votes load per meeting so no query
 * nears the API's row limit.
 */
export async function loadYearReviewInput(
  db: Db,
  bookClubId: string,
  year: number
): Promise<YearReviewInput> {
  const { start, end } = getUtcYearRange(year);

  const [membersRes, meetingsRes, rankingsRes] = await Promise.all([
    db
      .from("members")
      .select("user_id, joined_at, users!inner (name)")
      .eq("book_club_id", bookClubId),
    db
      .from("meetings")
      .select(
        `id, meeting_date, voting_deadline, is_finalized, tally_rules, selected_book_id,
         themes (submitted_by),
         picked:books!meetings_selected_book_id_fkey (id, title, cover_url, page_count),
         book_options (id, added_by, created_at, page_count_override,
           books!inner (id, title, author, cover_url, page_count))`
      )
      .eq("book_club_id", bookClubId)
      .gte("meeting_date", start)
      .lt("meeting_date", end),
    db
      .from("personal_rankings")
      .select("user_id, book_id, rank, books (id, title, cover_url)")
      .eq("book_club_id", bookClubId)
      .eq("year", year),
  ]);
  if (membersRes.error) throw membersRes.error;
  if (meetingsRes.error) throw meetingsRes.error;
  if (rankingsRes.error) throw rankingsRes.error;

  const members = membersRes.data.flatMap((m) =>
    m.user_id
      ? [{ userId: m.user_id, name: m.users.name, joinedAt: m.joined_at }]
      : []
  );
  const memberIds = new Set(members.map((m) => m.userId));

  const closed = meetingsRes.data.filter((m) =>
    isVotingClosed({
      isFinalized: m.is_finalized,
      votingDeadline: m.voting_deadline,
    })
  );
  const meetings = await Promise.all(
    closed.map(async (meeting): Promise<YearMeeting> => {
      const optionIds = meeting.book_options.map((o) => o.id);
      const [approvalRes, rankedRes, prefsRes] = await Promise.all([
        optionIds.length > 0
          ? db
              .from("votes")
              .select("user_id, book_option_id, created_at")
              .in("book_option_id", optionIds)
          : { data: [], error: null },
        db
          .from("meeting_ranked_votes")
          .select("user_id, book_option_id, rank, created_at")
          .eq("meeting_id", meeting.id),
        db
          .from("meeting_voting_preferences")
          .select("user_id, voting_method")
          .eq("meeting_id", meeting.id),
      ]);
      if (approvalRes.error) throw approvalRes.error;
      if (rankedRes.error) throw rankedRes.error;
      if (prefsRes.error) throw prefsRes.error;

      const approvalVotes = approvalRes.data.flatMap(
        ({ user_id, book_option_id, created_at }) =>
          user_id && book_option_id
            ? [{ user_id, book_option_id, created_at }]
            : []
      );
      const { approvalBallots, rankedBallots } = buildMeetingBallots({
        approvalVotes,
        rankedVotes: rankedRes.data,
        preferences: prefsRes.data.flatMap(({ user_id, voting_method }) =>
          isVotingMethod(voting_method) ? [{ user_id, voting_method }] : []
        ),
        memberIds,
      });

      const counted = new Set(
        [...approvalBallots, ...rankedBallots].map((b) => b.odId)
      );
      const lastVoteAt = new Map<string, string>();
      for (const { user_id, created_at } of [
        ...approvalVotes,
        ...rankedRes.data,
      ]) {
        if (!created_at || !counted.has(user_id)) continue;
        const seen = lastVoteAt.get(user_id);
        if (!seen || Date.parse(created_at) > Date.parse(seen)) {
          lastVoteAt.set(user_id, created_at);
        }
      }

      return {
        id: meeting.id,
        meetingDate: meeting.meeting_date,
        votingDeadline: meeting.voting_deadline,
        tallyRules: toTallyRules(meeting.tally_rules),
        pick: yearPick(meeting),
        themeSubmittedBy: meeting.themes?.submitted_by ?? null,
        options: meeting.book_options.map((o) => ({
          optionId: o.id,
          bookId: o.books.id,
          title: o.books.title,
          author: o.books.author,
          coverUrl: o.books.cover_url,
          pageCount: o.page_count_override ?? o.books.page_count,
          addedBy: o.added_by,
          createdAt: o.created_at,
        })),
        approvalBallots,
        rankedBallots,
        lastVoteAt: [...lastVoteAt].map(([userId, at]) => ({ userId, at })),
      };
    })
  );

  return {
    year,
    members,
    meetings,
    ...rankingRows(rankingsRes.data),
  };
}

/**
 * A finalized meeting's pick. Pages come from the winning nomination's
 * override when there is one, as the meeting page shows them.
 */
function yearPick(meeting: {
  is_finalized: boolean | null;
  picked: {
    id: string;
    title: string;
    cover_url: string | null;
    page_count: number | null;
  } | null;
  book_options: { page_count_override: number | null; books: { id: string } }[];
}): YearPick | null {
  const book = meeting.picked;
  if (!meeting.is_finalized || !book) return null;
  const option = meeting.book_options.find((o) => o.books.id === book.id);
  return {
    bookId: book.id,
    title: book.title,
    coverUrl: book.cover_url,
    pageCount: option?.page_count_override ?? book.page_count,
  };
}

/**
 * Year rankings and their books, keeping the rows the Club ranking keeps
 * (`getGlobalRankings`: the member and the book still exist), so Book of
 * the Year and the Club ranking always agree.
 */
function rankingRows(
  rows: {
    user_id: string | null;
    book_id: string | null;
    rank: number | null;
    books: { id: string; title: string; cover_url: string | null } | null;
  }[]
): Pick<YearReviewInput, "rankings" | "rankedBooks"> {
  const kept = rows.flatMap(({ user_id, book_id, rank, books }) =>
    user_id && book_id && books ? [{ user_id, book_id, rank, books }] : []
  );
  return {
    rankings: kept.map(({ user_id, book_id, rank }) => ({
      userId: user_id,
      bookId: book_id,
      rank,
    })),
    rankedBooks: [
      ...new Map(
        kept.map(({ books }) => [
          books.id,
          { bookId: books.id, title: books.title, coverUrl: books.cover_url },
        ])
      ).values(),
    ],
  };
}
