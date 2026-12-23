import "server-only";
import type { VotingResults } from "@readers-choice/contract/meetings";
import { validateRankedBallot } from "@readers-choice/core/ballot-validation";
import {
  buildMeetingBallots,
  seedFromString,
  type VotingMethod,
} from "@readers-choice/core/meeting-ballots";
import { isVotingClosed } from "@readers-choice/core/meeting-schedule";
import { UserError } from "@readers-choice/core/user-error";
import {
  runHybridIRV,
  type TallyRules,
} from "@readers-choice/core/voting-algorithm";
import { requireMember } from "./authz";
import type { Db } from "./db";
import { throwIfDbError } from "./errors";
import {
  getMeetingContext,
  MEETING_NOT_FOUND,
  type MeetingContext,
} from "./meetings";
import type { Viewer } from "./viewer";

export function isVotingMethod(value: unknown): value is VotingMethod {
  return value === "approval" || value === "ranked";
}

/**
 * Throw unless the meeting takes votes right now. The database functions
 * re-check this atomically; this gives precise errors up front.
 */
export function assertVotingOpen(meeting: MeetingContext): void {
  if (isVotingClosed(meeting)) throw new UserError("Voting has closed");
}

/** The viewer's chosen voting method for a meeting, if they've picked one. */
export async function getUserVotingPreference(
  { db, userId }: Viewer,
  meetingId: string
): Promise<VotingMethod | null> {
  const { data, error } = await db
    .from("meeting_voting_preferences")
    .select("voting_method")
    .eq("meeting_id", meetingId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return isVotingMethod(data?.voting_method) ? data.voting_method : null;
}

/** The viewer's ranked ballot for a meeting: option ids, best first. */
export async function getUserRanking(
  { db, userId }: Viewer,
  meetingId: string
): Promise<string[]> {
  const { data, error } = await db
    .from("meeting_ranked_votes")
    .select("book_option_id")
    .eq("meeting_id", meetingId)
    .eq("user_id", userId)
    .order("rank", { ascending: true });
  if (error) throw error;
  return data.map((v) => v.book_option_id);
}

export function toTallyRules(value: number): TallyRules {
  if (value === 1 || value === 2) return value;
  throw new Error(`Unknown tally rules: ${value}`);
}

/**
 * Calculate a meeting's results with the Hybrid IRV algorithm.
 *
 * Only current members' ballots count, each in the pool matching the voter's
 * voting preference. Random tie-breaks are seeded from the meeting ID so the
 * outcome is stable across requests. Refuses non-members. Returns null when
 * the meeting has no options, or voting is still open and the user isn't an
 * admin (only admins may watch the tally live).
 */
export async function calculateMeetingResults(
  db: Db,
  meetingId: string,
  userId: string
): Promise<VotingResults | null> {
  // Everything the meeting's id finds, then what its club's id does.
  const [meeting, optionsRes, rulesRes, rankedRes, prefsRes] =
    await Promise.all([
      getMeetingContext(db, meetingId),
      db
        .from("book_options")
        .select(
          "id, books!inner (id, title, author, cover_url), votes (user_id)"
        )
        .eq("meeting_id", meetingId)
        .order("id", { ascending: true }),
      db
        .from("meetings")
        .select("tally_rules")
        .eq("id", meetingId)
        .maybeSingle(),
      db
        .from("meeting_ranked_votes")
        .select("user_id, book_option_id, rank")
        .eq("meeting_id", meetingId),
      db
        .from("meeting_voting_preferences")
        .select("user_id, voting_method")
        .eq("meeting_id", meetingId),
    ]);
  const [viewer, membersRes] = await Promise.all([
    requireMember(db, meeting.bookClubId, userId, MEETING_NOT_FOUND),
    db.from("members").select("user_id").eq("book_club_id", meeting.bookClubId),
  ]);
  if (!isVotingClosed(meeting) && !viewer.isAdmin) return null;

  if (optionsRes.error) throw optionsRes.error;
  if (rulesRes.error) throw rulesRes.error;
  if (rankedRes.error) throw rankedRes.error;
  if (prefsRes.error) throw prefsRes.error;
  if (membersRes.error) throw membersRes.error;
  // Deleted since its context was read, a moment ago.
  if (!rulesRes.data) throw new UserError(MEETING_NOT_FOUND);

  const options = optionsRes.data;
  const tallyRules = toTallyRules(rulesRes.data.tally_rules);
  const memberIds = new Set(
    membersRes.data.flatMap((m) => (m.user_id ? [m.user_id] : []))
  );

  const bookDetails = options.map((option) => ({
    bookOptionId: option.id,
    bookId: option.books.id,
    title: option.books.title,
    author: option.books.author,
    coverUrl: option.books.cover_url,
  }));
  if (bookDetails.length === 0) return null;

  const optionIds = bookDetails.map((b) => b.bookOptionId);

  const { approvalBallots, rankedBallots } = buildMeetingBallots({
    approvalVotes: options.flatMap((option) =>
      option.votes.flatMap(({ user_id }) =>
        user_id ? [{ user_id, book_option_id: option.id }] : []
      )
    ),
    rankedVotes: rankedRes.data,
    preferences: prefsRes.data.flatMap(({ user_id, voting_method }) =>
      isVotingMethod(voting_method) ? [{ user_id, voting_method }] : []
    ),
    memberIds,
  });

  if (approvalBallots.length === 0 && rankedBallots.length === 0) {
    return {
      winner: null,
      rounds: [],
      voterBreakdown: { approvalVoters: 0, rankedVoters: 0, totalVoters: 0 },
      bookDetails,
      tallyRules,
    };
  }

  const result = runHybridIRV(
    optionIds,
    approvalBallots,
    rankedBallots,
    seedFromString(meetingId),
    tallyRules
  );

  const rounds: VotingResults["rounds"] = result.rounds.map((r) => ({
    round: r.round,
    bookSupport: r.bookSupport.map((s) => ({
      bookOptionId: s.bookId,
      support: s.support,
    })),
    eliminated: r.eliminated
      ? { bookOptionId: r.eliminated.bookId, reason: r.eliminated.reason }
      : null,
    transfers: r.transfers.map((t) => ({
      fromBookOptionId: t.fromBookId,
      toBookOptionId: t.toBookId,
      count: t.count,
    })),
    exhaustedVoters: r.exhaustedVoters,
    activeVoters: r.activeVoters,
    majorityThreshold: r.majorityThreshold,
    winner: r.winner,
    winnerTiebreak: r.winnerTiebreak,
  }));

  const winnerId = result.winner;
  const winnerBook = bookDetails.find((b) => b.bookOptionId === winnerId);
  const winningRound = rounds.find((r) => r.winner === winnerId);

  return {
    winner:
      winnerId && winnerBook
        ? {
            bookOptionId: winnerId,
            bookTitle: winnerBook.title,
            finalSupport:
              winningRound?.bookSupport.find((s) => s.bookOptionId === winnerId)
                ?.support ?? 0,
            wonInRound: winningRound?.round ?? rounds.length,
          }
        : null,
    rounds,
    voterBreakdown: result.voterBreakdown,
    bookDetails,
    tallyRules,
  };
}

/**
 * Cast or take back a user's approval vote, so that repeating a request (a
 * retry on a bad connection) can't undo it. The database only toggles, and
 * says where it left the vote: when another request got in between, toggle
 * again.
 */
export async function setApprovalVote(
  db: Db,
  bookOptionId: string,
  userId: string,
  voted: boolean
): Promise<void> {
  const { data, error: readError } = await db
    .from("votes")
    .select("user_id")
    .eq("book_option_id", bookOptionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (readError) throw readError;

  let now = data !== null;
  for (let tries = 0; now !== voted; tries++) {
    if (tries === 3) throw new Error("Vote kept changing under this request");
    const { data: after, error } = await db.rpc("toggle_book_vote", {
      p_book_option_id: bookOptionId,
      p_user_id: userId,
    });
    throwIfDbError(error);
    now = after === true;
  }
}

/** Switch a user's voting method; clears votes cast the other way. */
export async function setVotingMethod(
  db: Db,
  meetingId: string,
  userId: string,
  method: VotingMethod
): Promise<void> {
  const { error } = await db.rpc("set_meeting_voting_method", {
    p_meeting_id: meetingId,
    p_user_id: userId,
    p_method: method,
  });
  throwIfDbError(error);
}

/**
 * Replace a user's ranked ballot: option ids, best first. Every option must
 * belong to the meeting; the database re-checks the structure atomically.
 */
export async function saveRankedBallot(
  db: Db,
  meetingId: string,
  userId: string,
  ranking: readonly string[]
): Promise<void> {
  const { data: options, error: optionsError } = await db
    .from("book_options")
    .select("id")
    .eq("meeting_id", meetingId);
  if (optionsError) throw optionsError;

  const rankings = ranking.map((bookOptionId, index) => ({
    bookOptionId,
    rank: index + 1,
  }));
  const validation = validateRankedBallot(
    rankings,
    new Set(options.map((o) => o.id))
  );
  if (!validation.ok) throw new UserError(validation.error);

  const { error } = await db.rpc("save_meeting_ranked_votes", {
    p_meeting_id: meetingId,
    p_user_id: userId,
    p_rankings: rankings.map((r) => ({
      book_option_id: r.bookOptionId,
      rank: r.rank,
    })),
  });
  throwIfDbError(error);
}
