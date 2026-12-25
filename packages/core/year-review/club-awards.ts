/** Awards about the club as a whole. */

import { count } from "../plural";
import {
  ready,
  notEnough,
  entry,
  type AwardDefinition,
  type AwardEntry,
} from "./award";
import { sum } from "./math";

export const CLUB_AWARDS: AwardDefinition[] = [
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
];
