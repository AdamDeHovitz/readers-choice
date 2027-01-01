/** Awards for books and their authors. */

import { computeClubRanking } from "../club-ranking";
import { count } from "../plural";
import {
  podium,
  ready,
  notEnough,
  book,
  THRESHOLDS,
  type AwardDefinition,
  type AwardEntry,
  type AwardOutcome,
} from "./award";
import { month, monthDay, pct, ordinal } from "./award-text";
import { mean, stddev } from "./math";
import { type MeetingStats, type YearOption, type YearStats } from "./stats";

export const BOOK_AWARDS: AwardDefinition[] = [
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
            bookId: winner.bookId,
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

function supportOf(rows: { optionId: string; support: number }[], id: string) {
  return rows.find((r) => r.optionId === id)?.support ?? 0;
}

function coverageShare(m: MeetingStats, optionId: string): number {
  return m.coverage.get(optionId)! / m.ballots.length;
}

/** "Ursula K. Le Guin" from "Ursula K. Le Guin, Someone Else". */
function firstAuthor(author: string): string {
  return author.split(",")[0].trim();
}

function authorKey(author: string): string {
  return firstAuthor(author).toLowerCase().replace(/\s+/g, " ");
}
