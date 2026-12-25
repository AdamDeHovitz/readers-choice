/** Awards for members. Keep them kind: see awards.ts. */

import { count } from "../plural";
import {
  agreementBetween,
  agreementWithGroup,
  rankingAgreement,
} from "./agreement";
import {
  podium,
  entry,
  memberName,
  THRESHOLDS,
  type AwardDefinition,
  type Candidate,
  type Direction,
} from "./award";
import { pct, signed, duration } from "./award-text";
import { mean, median } from "./math";
import {
  compare,
  type MeetingStats,
  type YearOption,
  type YearStats,
} from "./stats";

export const MEMBER_AWARDS: AwardDefinition[] = [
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
];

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
  const noneFound =
    direction === "high"
      ? "No two members' rankings lined up this year."
      : "No two members' rankings were at odds this year.";
  return podium(
    candidates,
    direction,
    compared === 0
      ? `Needs two members who both ranked ${THRESHOLDS.sharedBooks} of ${s.year}'s books.`
      : noneFound,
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
