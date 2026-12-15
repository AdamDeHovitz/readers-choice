/**
 * The year-in-review awards. Each award reads YearStats and names its
 * winners (ties share the award) and runners-up, or says why there isn't
 * enough data yet. Admins curate the list; nothing here is stored.
 *
 * Every award counts only meetings that had votes (see YearStats.meetings),
 * and awards for people only go to current members. Keep awards kind: an
 * admin reviews each one, but there are no "least likely to win" prizes.
 */

import { computeClubRanking } from "../club-ranking";
import {
  agreementBetween,
  agreementWithGroup,
  rankingAgreement,
} from "./agreement";
import {
  buildYearStats,
  compare,
  type MeetingStats,
  type YearOption,
  type YearReviewInput,
  type YearStats,
} from "./stats";

export interface AwardEntry {
  /** 1 for the winners; ties share a place (1, 1, 3). */
  place: number;
  name: string;
  stat: string;
  detail: string | null;
  coverUrl: string | null;
}

export type AwardOutcome =
  | { status: "ready"; winners: AwardEntry[]; runnersUp: AwardEntry[] }
  | { status: "not_enough_data"; reason: string };

export type AwardKind = "club" | "book" | "member";

/**
 * How to present the result: "podium" ranks 1st, 2nd and 3rd; "winner"
 * features the winners and mentions runners-up in passing.
 */
export type AwardDisplay = "podium" | "winner";

export interface AwardDefinition {
  key: string;
  title: string;
  /** How it's worked out, in a sentence readers can check. */
  description: string;
  kind: AwardKind;
  /**
   * What publishing it tells members that the site otherwise keeps private:
   * who nominated what, or how people voted. Admins see a warning.
   */
  reveals?: AwardReveals;
  /** Defaults to "winner". */
  display?: AwardDisplay;
  compute: (stats: YearStats) => AwardOutcome;
}

export type AwardReveals = "nominations" | "ballots";

export interface ComputedAward {
  key: string;
  title: string;
  description: string;
  kind: AwardKind;
  reveals: AwardReveals | null;
  display: AwardDisplay;
  outcome: AwardOutcome;
}

/** Minimum samples, so one lucky pick can't take a title. */
export const THRESHOLDS = {
  /** Meetings an award comparing meetings needs. */
  meetings: 2,
  /** Nominations a member needs for per-nomination rates. */
  nominations: 3,
  /** Ballots a member needs for per-ballot habits. */
  ballots: 4,
  /** Meetings a pair needs in common to be compared. */
  sharedMeetings: 4,
  /** Members who ranked the year's books, for ranking awards. */
  rankers: 3,
  /** Books a pair needs to have both ranked to be compared. */
  sharedBooks: 5,
} as const;

export function computeYearReview(input: YearReviewInput): ComputedAward[] {
  const stats = buildYearStats(input);
  return AWARDS.map(({ compute, reveals, display, ...award }) => ({
    ...award,
    reveals: reveals ?? null,
    display: display ?? "winner",
    // The club's numbers also count picks made without a vote.
    outcome:
      stats.meetings.length === 0 && award.kind !== "club"
        ? notEnough(`No meetings had votes in ${stats.year}.`)
        : compute(stats),
  }));
}

export const AWARDS: AwardDefinition[] = [
  // The club -------------------------------------------------------------------
  {
    key: "year-in-numbers",
    title: "The Year in Numbers",
    description:
      "Books and pages count every book the club picked this year, voted on or not; a book picked at two meetings counts twice. Nominations and ballots count meetings that held a vote.",
    kind: "club",
    compute(s) {
      if (s.picks.length === 0 && s.meetings.length === 0) {
        return notEnough(`The club hasn't picked a book in ${s.year} yet.`);
      }
      const pages = sum(s.picks.map((p) => p.pageCount ?? 0));
      const nominations = s.meetings.flatMap((m) => m.options);
      const nominators = new Set(nominations.flatMap((o) => o.addedBy ?? []));
      const ballots = sum(s.meetings.map((m) => m.ballots.length));
      const voters = new Set(
        s.meetings.flatMap((m) => m.ballots.map((b) => b.userId))
      );
      const entries: AwardEntry[] = [
        entry(count(s.picks.length, "book"), "read this year"),
        ...(pages > 0
          ? [entry(count(pages, "page"), "across the books we read")]
          : []),
        ...(s.meetings.length > 0
          ? [
              entry(
                count(nominations.length, "nomination"),
                `from ${count(nominators.size, "member")}`
              ),
              entry(
                count(ballots, "ballot"),
                `cast by ${count(voters.size, "member")} in ${count(s.meetings.length, "vote")}`
              ),
            ]
          : []),
      ];
      return ready(entries);
    },
  },

  // Members --------------------------------------------------------------------
  {
    key: "hit-maker",
    title: "Hit Maker",
    description: "Who nominated the most books the club went on to pick.",
    kind: "member",
    display: "podium",
    reveals: "nominations",
    compute(s) {
      return podium(
        [...nominationsByMember(s)].flatMap(([userId, noms]) => {
          const wins = noms.filter((n) => n.won);
          if (wins.length === 0) return [];
          return {
            score: wins.length,
            entry: entry(
              memberName(s, userId),
              count(wins.length, "winning pick"),
              wins.map((n) => n.o.title).join(", ")
            ),
          };
        }),
        "high",
        "No member's nomination has won yet.",
        1
      );
    },
  },
  {
    key: "most-nominations",
    title: "Most Nominations",
    description: "Who nominated the most books.",
    kind: "member",
    display: "podium",
    reveals: "nominations",
    compute(s) {
      return podium(
        [...nominationsByMember(s)].map(([userId, noms]) => ({
          score: noms.length,
          entry: entry(
            memberName(s, userId),
            count(noms.length, "nomination"),
            `across ${count(new Set(noms.map((n) => n.m)).size, "meeting")}`
          ),
        })),
        "high",
        "Nobody nominated a book yet.",
        1
      );
    },
  },
  {
    key: "sharpshooter",
    title: "Sharpshooter",
    description: `The best win rate, among members with at least ${THRESHOLDS.nominations} nominations.`,
    kind: "member",
    display: "podium",
    reveals: "nominations",
    compute(s) {
      return podium(
        [...nominationsByMember(s)].flatMap(([userId, noms]) => {
          const wins = noms.filter((n) => n.won).length;
          if (noms.length < THRESHOLDS.nominations || wins === 0) return [];
          const rate = wins / noms.length;
          return {
            // More wins breaks a tie on rate.
            score: rate + wins / 1e6,
            entry: entry(
              memberName(s, userId),
              `${pct(rate)} of nominations won`,
              `${wins} of ${noms.length}`
            ),
          };
        }),
        "high",
        `Needs a member with a win and at least ${THRESHOLDS.nominations} nominations.`,
        1
      );
    },
  },
  {
    key: "crowd-pleaser",
    title: "Crowd Pleaser",
    description: `Whose nominations made it onto the most other people's ballots, on average (at least ${THRESHOLDS.nominations} nominations).`,
    kind: "member",
    display: "podium",
    reveals: "nominations",
    compute(s) {
      return podium(
        [...nominationsByMember(s)].flatMap(([userId, noms]) => {
          const shares = noms.flatMap(({ m, o }) => {
            const own = m.ballots.find((b) => b.userId === userId);
            const others = m.ballots.length - (own ? 1 : 0);
            if (others === 0) return [];
            const backed =
              m.coverage.get(o.optionId)! -
              (own?.included.has(o.optionId) ? 1 : 0);
            return backed / others;
          });
          if (shares.length < THRESHOLDS.nominations) return [];
          const avg = mean(shares);
          return {
            score: avg,
            entry: entry(
              memberName(s, userId),
              `on ${pct(avg)} of other ballots`,
              `average across ${count(shares.length, "nomination")}`
            ),
          };
        }),
        "high",
        `Needs a member with at least ${THRESHOLDS.nominations} nominations.`,
        1
      );
    },
  },
  {
    key: "most-dedicated-voter",
    title: "Most Dedicated Voter",
    description:
      "Who voted in the largest share of the meetings they could (since joining), then in the most. Ties share a place.",
    kind: "member",
    display: "podium",
    reveals: "ballots",
    compute(s) {
      return podium(
        [...s.members.values()].flatMap((member) => {
          const joined = member.joinedAt ? Date.parse(member.joinedAt) : 0;
          const votedIn = (m: MeetingStats) =>
            m.ballots.some((b) => b.userId === member.userId);
          // A meeting before the recorded join date still counts if they
          // voted in it (members added after the fact).
          const eligible = s.meetings.filter(
            (m) => Date.parse(m.meeting.meetingDate) >= joined || votedIn(m)
          );
          if (eligible.length < THRESHOLDS.meetings) return [];
          const voted = eligible.filter(votedIn).length;
          if (voted === 0) return [];
          return {
            score: voted / eligible.length + voted / 1e6,
            entry: entry(
              member.name,
              `voted in ${voted} of ${count(eligible.length, "meeting")}`
            ),
          };
        }),
        "high",
        "Needs a member who could vote in two meetings.",
        1
      );
    },
  },
  {
    key: "bellwether",
    title: "Bellwether",
    description:
      "Who most often backed the eventual winner: approved it, or had it as their top remaining choice in the deciding round.",
    kind: "member",
    display: "podium",
    reveals: "ballots",
    compute(s) {
      const tally = new Map<string, { backed: number; votes: number }>();
      for (const m of s.meetings) {
        if (!m.winner || !m.rounds) continue;
        const finalists = new Set(m.rounds.final.map((r) => r.optionId));
        for (const b of m.ballots) {
          const backed =
            b.method === "approval"
              ? b.included.has(m.winner.optionId)
              : b.order.find((id) => finalists.has(id)) === m.winner.optionId;
          const t = tally.get(b.userId) ?? { backed: 0, votes: 0 };
          tally.set(b.userId, {
            backed: t.backed + (backed ? 1 : 0),
            votes: t.votes + 1,
          });
        }
      }
      return podium(
        [...tally].flatMap(([userId, t]) =>
          !s.members.has(userId) || t.votes < THRESHOLDS.ballots
            ? []
            : {
                score: t.backed / t.votes + t.votes / 1e6,
                entry: entry(
                  memberName(s, userId),
                  `backed the winner in ${t.backed} of ${count(t.votes, "vote")}`,
                  pct(t.backed / t.votes)
                ),
              }
        ),
        "high",
        `Needs a member who voted in ${THRESHOLDS.ballots} finalized meetings.`,
        1
      );
    },
  },
  {
    key: "hive-mind",
    title: "Hive Mind",
    description:
      "Whose ballots looked most like everyone else's. Each meeting compares a ballot with the average of the others (leaving out the voter's own nominations), from 1 (identical) through 0 (unrelated) to -1 (opposite).",
    kind: "member",
    reveals: "ballots",
    compute: (s) => groupAgreementPodium(s, "high"),
  },
  {
    key: "independent-thinker",
    title: "Independent Thinker",
    description:
      "Whose ballots looked least like everyone else's, on the same measure as Hive Mind.",
    kind: "member",
    reveals: "ballots",
    compute: (s) => groupAgreementPodium(s, "low"),
  },
  {
    key: "taste-twins",
    title: "Taste Twins",
    description: `The two members whose ballots matched most closely, across at least ${THRESHOLDS.sharedMeetings} meetings they both voted in.`,
    kind: "member",
    display: "podium",
    reveals: "ballots",
    compute(s) {
      const pairs = new Map<string, { a: string; b: string; rs: number[] }>();
      for (const m of s.meetings) {
        const ballots = m.ballots.filter((b) => s.members.has(b.userId));
        for (let i = 0; i < ballots.length; i++) {
          for (let j = i + 1; j < ballots.length; j++) {
            const [a, b] = [ballots[i], ballots[j]].sort((x, y) =>
              compare(x.userId, y.userId)
            );
            const r = agreementBetween(m, a, b);
            if (r === null) continue;
            const key = `${a.userId} ${b.userId}`;
            const pair = pairs.get(key) ?? { a: a.userId, b: b.userId, rs: [] };
            pair.rs.push(r);
            pairs.set(key, pair);
          }
        }
      }
      return podium(
        [...pairs.values()].flatMap(({ a, b, rs }) => {
          if (rs.length < THRESHOLDS.sharedMeetings) return [];
          const r = mean(rs);
          return {
            score: r,
            entry: entry(
              `${memberName(s, a)} & ${memberName(s, b)}`,
              `agreement ${signed(r)}`,
              `across ${count(rs.length, "vote")} together`
            ),
          };
        }),
        "high",
        `Needs two members who voted in ${THRESHOLDS.sharedMeetings} of the same meetings.`,
        1
      );
    },
  },
  {
    key: "kindred-spirits",
    title: "Kindred Spirits",
    description: `The two members whose year-end rankings lined up most closely, over at least ${THRESHOLDS.sharedBooks} books they both ranked, from 1 (the same order) through 0 (unrelated) to -1 (the exact reverse). Only pairs above 0 count.`,
    kind: "member",
    display: "podium",
    compute: (s) => rankingPairsPodium(s, "high"),
  },
  {
    key: "opposites-attract",
    title: "Opposites Attract",
    description:
      "The two members whose year-end rankings disagreed the most, on the same measure as Kindred Spirits. Only pairs below 0 count.",
    kind: "member",
    compute: (s) => rankingPairsPodium(s, "low"),
  },
  {
    key: "first-off-the-blocks",
    title: "First Off the Blocks",
    description: "Who was most often the first to nominate a book.",
    kind: "member",
    reveals: "nominations",
    compute(s) {
      const firsts = new Map<string, number>();
      for (const m of s.meetings) {
        const first = [...m.options]
          .filter((o) => o.createdAt && o.addedBy)
          .sort((a, b) =>
            compare(a.createdAt!, b.createdAt!, a.optionId, b.optionId)
          )[0];
        if (first)
          firsts.set(first.addedBy!, (firsts.get(first.addedBy!) ?? 0) + 1);
      }
      const nominated = nominationsByMember(s);
      return podium(
        [...firsts].flatMap(([userId, n]) => {
          if (!s.members.has(userId) || n < 2) return [];
          const meetings = new Set(nominated.get(userId)?.map((x) => x.m)).size;
          return {
            score: n,
            entry: entry(
              memberName(s, userId),
              `first to nominate ${count(n, "time")}`,
              `out of ${count(meetings, "meeting")} they nominated in`
            ),
          };
        }),
        "high",
        "Nobody nominated first more than once.",
        1
      );
    },
  },
  {
    key: "early-bird",
    title: "Early Bird",
    description: `Who settled their ballot furthest ahead of the deadline, typically (at least ${THRESHOLDS.ballots} votes). Uses the last time each member changed their ballot.`,
    kind: "member",
    reveals: "ballots",
    compute: (s) => voteTimingPodium(s, "high"),
  },
  {
    key: "buzzer-beater",
    title: "Buzzer Beater",
    description: `Who settled their ballot closest to the deadline, typically (at least ${THRESHOLDS.ballots} votes). Uses the last time each member changed their ballot.`,
    kind: "member",
    reveals: "ballots",
    compute: (s) => voteTimingPodium(s, "low"),
  },
  {
    key: "yes-to-everything",
    title: "Yes to Everything",
    description: `Who put the biggest share of each meeting's nominations on their ballot (at least ${THRESHOLDS.ballots} ballots).`,
    kind: "member",
    reveals: "ballots",
    compute: (s) => ballotBreadthPodium(s, "high"),
  },
  {
    key: "discerning-palate",
    title: "Discerning Palate",
    description: `Who put the smallest share of each meeting's nominations on their ballot (at least ${THRESHOLDS.ballots} ballots).`,
    kind: "member",
    reveals: "ballots",
    compute: (s) => ballotBreadthPodium(s, "low"),
  },
  {
    key: "doorstopper-devotee",
    title: "Doorstopper Devotee",
    description: `Whose nominations were longest on average (at least ${THRESHOLDS.nominations} with page counts).`,
    kind: "member",
    reveals: "nominations",
    compute(s) {
      return podium(
        [...nominationsByMember(s)].flatMap(([userId, noms]) => {
          const paged = noms.filter((n) => n.o.pageCount);
          if (paged.length < THRESHOLDS.nominations) return [];
          const longest = paged.reduce((a, b) =>
            b.o.pageCount! > a.o.pageCount! ? b : a
          );
          const avg = mean(paged.map((n) => n.o.pageCount!));
          return {
            score: avg,
            entry: entry(
              memberName(s, userId),
              `${count(Math.round(avg), "page")} on average`,
              `longest: ${longest.o.title} (${count(longest.o.pageCount!, "page")})`
            ),
          };
        }),
        "high",
        `Needs a member with ${THRESHOLDS.nominations} nominations that have page counts.`,
        1
      );
    },
  },
  {
    key: "theme-setter",
    title: "Theme Setter",
    description: "Who suggested the themes of the most meetings.",
    kind: "member",
    compute(s) {
      const themes = new Map<string, number>();
      for (const m of s.meetings) {
        const by = m.meeting.themeSubmittedBy;
        if (by && s.members.has(by)) themes.set(by, (themes.get(by) ?? 0) + 1);
      }
      return podium(
        [...themes].flatMap(([userId, n]) =>
          n < 2
            ? []
            : {
                score: n,
                entry: entry(
                  memberName(s, userId),
                  `set the theme for ${count(n, "meeting")}`
                ),
              }
        ),
        "high",
        "Nobody's theme was used twice.",
        1
      );
    },
  },

  // Books ----------------------------------------------------------------------
  {
    key: "book-of-the-year",
    title: "Book of the Year",
    description:
      "The top book in everyone's year-end rankings combined (the Club ranking).",
    kind: "book",
    display: "podium",
    compute(s) {
      const short = tooFewRankers(s);
      if (short) return short;
      return podium(
        computeClubRanking(s.rankings).placed.flatMap((r) => {
          const option = s.rankedBooks.get(r.bookId);
          if (!option) return [];
          return {
            score: r.score,
            entry: book(
              option,
              `scored ${Math.round(r.score * 100)} of 100`,
              `average rank #${r.averageRank.toFixed(1)} from ${count(r.readers, "reader")}`
            ),
          };
        }),
        "high",
        "Nobody has ranked the year's books yet.",
        1
      );
    },
  },
  {
    key: "landslide",
    title: "Landslide",
    description:
      "The winner with the biggest share of support in the first round.",
    kind: "book",
    compute(s) {
      return podium(
        s.meetings.flatMap((m) => {
          if (!m.winner || !m.rounds) return [];
          const won = supportOf(m.rounds.first, m.winner.optionId);
          const share = won / m.rounds.activeVoters;
          return {
            score: share,
            entry: book(
              m.winner,
              `${pct(share)} support in round 1`,
              `${month(m)} · ${won} of ${count(m.rounds.activeVoters, "voter")}`
            ),
          };
        }),
        "high",
        "Needs two meetings with a finalized pick."
      );
    },
  },
  {
    key: "photo-finish",
    title: "Photo Finish",
    description:
      "The closest race: the smallest gap between the winner and the runner-up in the deciding round.",
    kind: "book",
    compute(s) {
      return podium(
        s.meetings.flatMap((m) => {
          if (!m.winner || !m.rounds) return [];
          const won = supportOf(m.rounds.final, m.winner.optionId);
          const next = m.rounds.final.find(
            (r) => r.optionId !== m.winner!.optionId
          );
          if (!next) return [];
          const rival = m.optionById.get(next.optionId)!;
          return {
            score: won - next.support,
            entry: book(
              m.winner,
              won === next.support
                ? `tied ${won}–${next.support} with ${rival.title}, won the tiebreak`
                : `won ${won}–${next.support} over ${rival.title}`,
              `${month(m)} · ${count(m.rounds.activeVoters, "voter")}`
            ),
          };
        }),
        "low",
        "Needs two meetings with a finalized pick."
      );
    },
  },
  {
    key: "dark-horse",
    title: "Dark Horse",
    description:
      "The winner that came from furthest behind in the first round.",
    kind: "book",
    compute(s) {
      return podium(
        s.meetings.flatMap((m) => {
          if (!m.winner || !m.rounds) return [];
          const won = supportOf(m.rounds.first, m.winner.optionId);
          const place =
            1 + m.rounds.first.filter((r) => r.support > won).length;
          if (place < 2) return [];
          const share = won / m.rounds.activeVoters;
          return {
            // Further back first; then the smaller first-round share.
            score: place - share,
            entry: book(
              m.winner,
              `${ordinal(place)} in round 1 with ${pct(share)}`,
              `${month(m)} · won in round ${m.rounds.roundCount}`
            ),
          };
        }),
        "high",
        "No winner came from behind this year.",
        1
      );
    },
  },
  {
    key: "everybodys-second-choice",
    title: "Everybody's Second Choice",
    description:
      "A winner without a first-round majority that made it onto the most ballots.",
    kind: "book",
    compute(s) {
      return podium(
        s.meetings.flatMap((m) => {
          if (!m.winner || !m.rounds || m.rounds.roundCount < 2) return [];
          const share = coverageShare(m, m.winner.optionId);
          const first =
            supportOf(m.rounds.first, m.winner.optionId) /
            m.rounds.activeVoters;
          return {
            score: share - first / 100,
            entry: book(
              m.winner,
              `on ${pct(share)} of ballots`,
              `${month(m)} · ${pct(first)} in round 1, won in round ${m.rounds.roundCount}`
            ),
          };
        }),
        "high",
        "Every winner this year had a first-round majority.",
        1
      );
    },
  },
  {
    key: "best-of-the-rest",
    title: "Best Book That Didn't Win",
    description: "The losing nomination that made it onto the most ballots.",
    kind: "book",
    compute(s) {
      return podium(
        s.meetings.flatMap((m) => {
          const winner = m.winner;
          if (!winner || m.ballots.length < 3) return [];
          return m.options
            .filter((o) => o.optionId !== winner.optionId)
            .map((o) => {
              const share = coverageShare(m, o.optionId);
              return {
                score: share,
                entry: book(
                  o,
                  `on ${pct(share)} of ballots`,
                  `${month(m)} · lost to ${winner.title}`
                ),
              };
            });
        }),
        "high",
        "Needs a finalized meeting with at least three voters.",
        1
      );
    },
  },
  {
    key: "comeback-author",
    title: "Comeback Author",
    description: "Authors who lost a vote, then won a later one.",
    kind: "book",
    compute(s) {
      const firstLoss = new Map<string, { m: MeetingStats; o: YearOption }>();
      const comebacks = new Map<string, AwardEntry>();
      for (const m of s.meetings) {
        const winner = m.winner;
        if (!winner) continue;
        // Only a loss at an earlier meeting counts.
        const author = authorKey(winner.author);
        const loss = firstLoss.get(author);
        if (author && loss && !comebacks.has(author)) {
          comebacks.set(author, {
            place: 1,
            name: firstAuthor(winner.author),
            stat: `won with ${winner.title} in ${month(m)}`,
            detail: `after losing with ${loss.o.title} in ${month(loss.m)}`,
            coverUrl: winner.coverUrl,
          });
        }
        for (const o of m.options) {
          const key = authorKey(o.author);
          if (key && o.optionId !== winner.optionId && !firstLoss.has(key)) {
            firstLoss.set(key, { m, o });
          }
        }
      }
      return comebacks.size > 0
        ? ready([...comebacks.values()])
        : notEnough("No author lost and then won this year.");
    },
  },
  {
    key: "perennial-bridesmaid",
    title: "Perennial Bridesmaid",
    description:
      "Books nominated at more than one meeting that never got picked.",
    kind: "book",
    compute(s) {
      const winners = new Set(
        s.meetings.flatMap((m) => m.winner?.bookId ?? [])
      );
      const byBook = new Map<string, MeetingStats[]>();
      // Only decided meetings: a book can't have lost a vote still open.
      for (const m of s.meetings.filter((m) => m.winner)) {
        for (const o of m.options) {
          byBook.set(o.bookId, [...(byBook.get(o.bookId) ?? []), m]);
        }
      }
      const entries = [...byBook.entries()]
        .filter(([bookId, ms]) => ms.length >= 2 && !winners.has(bookId))
        .sort((a, b) => b[1].length - a[1].length)
        .map(([bookId, ms]) =>
          book(
            s.books.get(bookId)!,
            `nominated ${count(ms.length, "time")}, never picked`,
            ms.map(monthDay).join(", ")
          )
        );
      return entries.length > 0
        ? ready(entries)
        : notEnough("No book was nominated twice without winning.");
    },
  },
  {
    key: "doorstopper",
    title: "Doorstopper",
    description: "The longest book the club picked.",
    kind: "book",
    compute(s) {
      return podium(
        s.meetings.flatMap((m) =>
          m.winner?.pageCount
            ? {
                score: m.winner.pageCount,
                entry: book(
                  m.winner,
                  count(m.winner.pageCount, "page"),
                  month(m)
                ),
              }
            : []
        ),
        "high",
        "Needs page counts for two of the year's picks."
      );
    },
  },
  {
    key: "most-divisive",
    title: "Most Divisive",
    description:
      "The book members' year-end rankings disagreed on most (at least 3 rankings).",
    kind: "book",
    compute(s) {
      const short = tooFewRankers(s);
      if (short) return short;
      return podium(
        [...positionsByBook(s)].flatMap(([bookId, ps]) => {
          const option = s.rankedBooks.get(bookId);
          if (!option || ps.length < 3) return [];
          const ranks = ps.map((p) => p.rank);
          return {
            score: stddev(ps.map((p) => p.position)),
            entry: book(
              option,
              `ranked anywhere from #${Math.min(...ranks)} to #${Math.max(...ranks)}`,
              `by ${count(ps.length, "reader")}`
            ),
          };
        }),
        "high",
        "No book has 3 rankings yet.",
        1
      );
    },
  },
  {
    key: "buyers-remorse",
    title: "Buyer's Remorse",
    description:
      "The pick that finished lowest in members' year-end rankings, on average (at least 3 rankings).",
    kind: "book",
    compute(s) {
      const short = tooFewRankers(s);
      if (short) return short;
      return podium(
        [...positionsByBook(s)].flatMap(([bookId, ps]) => {
          const option = s.rankedBooks.get(bookId);
          if (!option || ps.length < 3) return [];
          const last = ps.filter((p) => p.position === 0).length;
          return {
            score: mean(ps.map((p) => p.position)),
            entry: book(
              option,
              last > 0
                ? `ranked last by ${last} of ${count(ps.length, "reader")}`
                : `average rank #${mean(ps.map((p) => p.rank)).toFixed(1)}`,
              null
            ),
          };
        }),
        "low",
        "No book has 3 rankings yet.",
        1,
        false
      );
    },
  },
];

// Shared measures -------------------------------------------------------------

function groupAgreementPodium(s: YearStats, direction: Direction) {
  const scores = new Map<string, number[]>();
  for (const m of s.meetings) {
    for (const [userId, r] of agreementWithGroup(m)) {
      scores.set(userId, [...(scores.get(userId) ?? []), r]);
    }
  }
  return podium(
    [...scores].flatMap(([userId, rs]) => {
      if (!s.members.has(userId) || rs.length < THRESHOLDS.ballots) return [];
      const r = mean(rs);
      return {
        score: r,
        entry: entry(
          memberName(s, userId),
          `agreement ${signed(r)}`,
          `across ${count(rs.length, "vote")}`
        ),
      };
    }),
    direction,
    `Needs a member who voted in ${THRESHOLDS.ballots} meetings with at least 3 voters.`,
    1,
    // No ranking at the end where ranking people could sting.
    direction !== "low"
  );
}

/**
 * Pairs of current members, by how alike their year rankings are. "high"
 * counts only pairs that agree and "low" only pairs that disagree, so a
 * small club never calls a clashing pair kindred, or vice versa.
 */
function rankingPairsPodium(s: YearStats, direction: Direction) {
  const byUser = new Map<string, Map<string, number>>();
  for (const r of s.rankings) {
    if (r.rank === null || !s.members.has(r.userId)) continue;
    const ranks = byUser.get(r.userId) ?? new Map<string, number>();
    ranks.set(r.bookId, r.rank);
    byUser.set(r.userId, ranks);
  }
  const users = [...byUser.keys()].sort(compare);
  let compared = 0;
  const candidates: Candidate[] = [];
  for (let i = 0; i < users.length; i++) {
    for (let j = i + 1; j < users.length; j++) {
      const [a, b] = [users[i], users[j]];
      const result = rankingAgreement(byUser.get(a)!, byUser.get(b)!);
      if (!result || result.shared < THRESHOLDS.sharedBooks) continue;
      compared++;
      if (direction === "high" ? result.r <= 0 : result.r >= 0) continue;
      candidates.push({
        score: result.r,
        entry: entry(
          `${memberName(s, a)} & ${memberName(s, b)}`,
          `agreement ${signed(result.r)}`,
          `across ${count(result.shared, "book")} they both ranked`
        ),
      });
    }
  }
  return podium(
    candidates,
    direction,
    compared === 0
      ? `Needs two members who both ranked ${THRESHOLDS.sharedBooks} of ${s.year}'s books.`
      : direction === "high"
        ? "No two members' rankings lined up this year."
        : "No two members' rankings were at odds this year.",
    1,
    // No ranking at the end where ranking people could sting.
    direction !== "low"
  );
}

function ballotBreadthPodium(s: YearStats, direction: Direction) {
  const shares = new Map<string, number[]>();
  for (const m of s.meetings) {
    if (m.options.length < 3) continue;
    for (const b of m.ballots) {
      shares.set(b.userId, [
        ...(shares.get(b.userId) ?? []),
        b.included.size / m.options.length,
      ]);
    }
  }
  return podium(
    [...shares].flatMap(([userId, xs]) => {
      if (!s.members.has(userId) || xs.length < THRESHOLDS.ballots) return [];
      const avg = mean(xs);
      return {
        score: avg,
        entry: entry(
          memberName(s, userId),
          `backed ${pct(avg)} of the nominations`,
          `on average, across ${count(xs.length, "ballot")}`
        ),
      };
    }),
    direction,
    `Needs a member with ${THRESHOLDS.ballots} ballots.`,
    1,
    // No ranking at the end where ranking people could sting.
    direction !== "low"
  );
}

function voteTimingPodium(s: YearStats, direction: Direction) {
  const leads = new Map<string, number[]>();
  for (const m of s.meetings) {
    const deadline = m.meeting.votingDeadline;
    if (!deadline) continue;
    for (const { userId, at } of m.meeting.lastVoteAt) {
      const lead = Date.parse(deadline) - Date.parse(at);
      if (Number.isNaN(lead) || lead < 0) continue;
      leads.set(userId, [...(leads.get(userId) ?? []), lead]);
    }
  }
  return podium(
    [...leads].flatMap(([userId, xs]) => {
      if (!s.members.has(userId) || xs.length < THRESHOLDS.ballots) return [];
      const typical = median(xs);
      return {
        score: typical,
        entry: entry(
          memberName(s, userId),
          `typically settled ${duration(typical)} before the deadline`,
          direction === "low"
            ? `closest call: ${duration(Math.min(...xs))}`
            : `earliest: ${duration(Math.max(...xs))} ahead`
        ),
      };
    }),
    direction,
    `Needs a member who voted in ${THRESHOLDS.ballots} meetings with deadlines.`,
    1
  );
}

interface Nomination {
  m: MeetingStats;
  o: YearOption;
  won: boolean;
}

/** Current members' nominations. */
function nominationsByMember(s: YearStats): Map<string, Nomination[]> {
  const result = new Map<string, Nomination[]>();
  for (const m of s.meetings) {
    for (const o of m.options) {
      if (!o.addedBy || !s.members.has(o.addedBy)) continue;
      const list = result.get(o.addedBy) ?? [];
      list.push({ m, o, won: m.winner?.optionId === o.optionId });
      result.set(o.addedBy, list);
    }
  }
  return result;
}

function tooFewRankers(s: YearStats): AwardOutcome | null {
  const rankers = new Set(
    s.rankings.filter((r) => r.rank !== null).map((r) => r.userId)
  ).size;
  return rankers < THRESHOLDS.rankers
    ? notEnough(
        `${count(rankers, "member")} ranked ${s.year}'s books so far; needs ${THRESHOLDS.rankers}.`
      )
    : null;
}

/**
 * Each book's place in each member's year ranking, scaled from 1 (their
 * top book) to 0 (their last). Members who ranked one book are skipped.
 */
function positionsByBook(
  s: YearStats
): Map<string, { rank: number; position: number }[]> {
  const byUser = new Map<string, { bookId: string; rank: number }[]>();
  for (const r of s.rankings) {
    if (r.rank === null) continue;
    byUser.set(r.userId, [
      ...(byUser.get(r.userId) ?? []),
      { bookId: r.bookId, rank: r.rank },
    ]);
  }
  const result = new Map<string, { rank: number; position: number }[]>();
  for (const ranked of byUser.values()) {
    if (ranked.length < 2) continue;
    const sorted = [...ranked].sort((a, b) => a.rank - b.rank);
    sorted.forEach(({ bookId, rank }, i) => {
      result.set(bookId, [
        ...(result.get(bookId) ?? []),
        { rank, position: 1 - i / (sorted.length - 1) },
      ]);
    });
  }
  return result;
}

// Ranking candidates ------------------------------------------------------------

type Direction = "high" | "low";

interface Candidate {
  score: number;
  entry: AwardEntry;
}

/**
 * Winners are every candidate tied for the best score. Runners-up are
 * everyone else who places 2nd or 3rd (ties share a place, so 1, 1, 3), or
 * nobody when `runnersUp` is false. A tie is never split. Too few
 * candidates means there isn't enough data.
 */
function podium(
  candidates: Candidate[],
  direction: Direction,
  reason: string,
  minCandidates: number = THRESHOLDS.meetings,
  runnersUp = true
): AwardOutcome {
  if (candidates.length < minCandidates || candidates.length === 0) {
    return notEnough(reason);
  }
  const sign = direction === "high" ? -1 : 1;
  const sorted = [...candidates].sort(
    (a, b) => sign * (a.score - b.score) || compare(a.entry.name, b.entry.name)
  );
  const placed = sorted.map((c) => ({
    ...c.entry,
    place: 1 + sorted.findIndex((d) => Math.abs(d.score - c.score) < 1e-9),
  }));
  return ready(
    placed.filter((e) => e.place === 1),
    runnersUp ? placed.filter((e) => e.place > 1 && e.place <= 3) : []
  );
}

function ready(
  winners: AwardEntry[],
  runnersUp: AwardEntry[] = []
): AwardOutcome {
  return { status: "ready", winners, runnersUp };
}

function notEnough(reason: string): AwardOutcome {
  return { status: "not_enough_data", reason };
}

// Formatting -------------------------------------------------------------------

function entry(
  name: string,
  stat: string,
  detail: string | null = null
): AwardEntry {
  return { place: 1, name, stat, detail, coverUrl: null };
}

function book(
  o: { title: string; coverUrl: string | null },
  stat: string,
  detail: string | null
): AwardEntry {
  return { place: 1, name: o.title, stat, detail, coverUrl: o.coverUrl };
}

function memberName(s: YearStats, userId: string): string {
  return s.members.get(userId)?.name ?? "A former member";
}

function supportOf(rows: { optionId: string; support: number }[], id: string) {
  return rows.find((r) => r.optionId === id)?.support ?? 0;
}

function coverageShare(m: MeetingStats, optionId: string): number {
  return m.coverage.get(optionId)! / m.ballots.length;
}

function month(m: MeetingStats): string {
  return new Date(m.meeting.meetingDate).toLocaleDateString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
}

/** "Aug 1": tells apart two meetings in the same month. */
function monthDay(m: MeetingStats): string {
  return new Date(m.meeting.meetingDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "Ursula K. Le Guin" from "Ursula K. Le Guin, Someone Else". */
function firstAuthor(author: string): string {
  return author.split(",")[0].trim();
}

function authorKey(author: string): string {
  return firstAuthor(author).toLowerCase().replace(/\s+/g, " ");
}

function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

function signed(r: number): string {
  return r.toFixed(2);
}

function ordinal(n: number): string {
  const suffix =
    n % 100 >= 11 && n % 100 <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ??
        "th");
  return `${n}${suffix}`;
}

function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 90) return count(minutes, "minute");
  const hours = Math.round(ms / 3_600_000);
  if (hours < 48) return count(hours, "hour");
  return count(Math.round(ms / 86_400_000), "day");
}

function sum(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0);
}

function mean(xs: number[]): number {
  return sum(xs) / xs.length;
}

function median(xs: number[]): number {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function stddev(xs: number[]): number {
  const m = mean(xs);
  return Math.sqrt(sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1));
}
