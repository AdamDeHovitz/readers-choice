import {
  buildMeetingBallots,
  seedFromString,
  type VotingMethod,
} from "@readers-choice/core/meeting-ballots";
import { getUtcYear } from "@readers-choice/core/utc-year";
import {
  CURRENT_TALLY_RULES,
  runHybridIRV,
  type TallyRules,
} from "@readers-choice/core/voting-algorithm";
import { PAST_MEETINGS, type DemoCatalog, type DemoMonth } from "./catalog";
import { DEMO_CLUB_ID, DEMO_VISITOR_ID, demoEmail, demoId } from "./ids";

/**
 * Turn the demo catalog into the club's rows for a given day: the payload of
 * the replace_demo_club database function (see its migration), with the
 * same keys and column names.
 *
 * The same day always gives the same rows. Dates are relative to `now`, so
 * the club always has a meeting open for nominations, one open for voting
 * and a year of finalized ones. The catalog's months rotate once per
 * calendar month: last month's vote becomes the latest finalized meeting,
 * the nominating meeting moves to voting, and a new month comes up.
 *
 * Members' votes and rankings come from a stable "taste" per member and
 * book, so a meeting keeps the same ballots as it moves through the window,
 * and each finalized meeting's pick is what the real tally says won.
 */

export type DemoClubData = {
  club: { id: string; name: string; description: string; created_by: string };
  users: { id: string; email: string; name: string }[];
  books: {
    id: string;
    external_id: string;
    title: string;
    author: string;
    description: string;
    page_count: number | null;
    published_year: number;
    cover_url: string;
  }[];
  members: { user_id: string; is_admin: boolean }[];
  themes: {
    id: string;
    name: string;
    description: string | null;
    submitted_by: string;
  }[];
  theme_votes: { theme_id: string; user_id: string }[];
  meetings: {
    id: string;
    meeting_date: string;
    nomination_deadline: string;
    voting_deadline: string;
    theme_id: string;
    is_finalized: boolean;
    finalized_at: string | null;
    finalized_by: string | null;
    selected_book_id: string | null;
    details: string | null;
    /** The rules the pick was counted with (tallyWinner). */
    tally_rules: TallyRules;
  }[];
  book_options: {
    id: string;
    meeting_id: string;
    book_id: string;
    added_by: string;
    nomination_note: string | null;
  }[];
  voting_preferences: {
    meeting_id: string;
    user_id: string;
    voting_method: VotingMethod;
  }[];
  votes: { book_option_id: string; user_id: string }[];
  ranked_votes: {
    meeting_id: string;
    user_id: string;
    book_option_id: string;
    rank: number;
  }[];
  personal_rankings: {
    user_id: string;
    book_id: string;
    year: number;
    rank: number | null;
  }[];
};

type Stage = "finalized" | "voting" | "nominating";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Meetings and deadlines fall at 18:30 UTC: evening in Europe, daytime in the Americas. */
const MEETING_TIME_MS = 18.5 * 60 * 60 * 1000;
/** The voting meeting is this many days away; meetings are 30 days apart. */
const NEXT_MEETING_IN_DAYS = 9;
const MEETING_INTERVAL_DAYS = 30;

/** A number in [0, 1) that depends only on `key`. */
function chance(key: string): number {
  // mulberry32, one step: spreads FNV's output across the range.
  let t = (seedFromString(key) + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pick<T>(items: readonly T[], key: string): T {
  return items[Math.floor(chance(key) * items.length)];
}

const bookId = (bookKey: string) => demoId(`book:${bookKey}`);
const themeId = (name: string) => demoId(`theme:${name}`);

export function buildDemoClub(catalog: DemoCatalog, now: Date): DemoClubData {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const day = (offset: number) =>
    new Date(today + offset * DAY_MS + MEETING_TIME_MS).toISOString();

  const people = [
    ...catalog.members.map((m) => ({
      key: m.key,
      id: demoId(`user:${m.key}`),
      name: m.name,
      isAdmin: m.admin,
    })),
    // An admin, so visitors see the admin controls too (writes are refused).
    {
      key: "visitor",
      id: DEMO_VISITOR_ID,
      name: catalog.visitor.name,
      isAdmin: true,
    },
  ];
  const members = people.filter((p) => p.id !== DEMO_VISITOR_ID);
  const founder = members[0];
  const memberIds = new Set(people.map((p) => p.id));

  /** How much a person likes a book: their ballots and rankings follow it. */
  const byTaste = (personKey: string) => (a: string, b: string) =>
    chance(`taste:${personKey}:${b}`) - chance(`taste:${personKey}:${a}`);

  const data: DemoClubData = {
    club: {
      id: DEMO_CLUB_ID,
      name: catalog.club.name,
      description: catalog.club.description,
      created_by: founder.id,
    },
    users: people.map((p) => ({
      id: p.id,
      email: demoEmail(p.key),
      name: p.name,
    })),
    books: catalog.months.flatMap((month) =>
      month.books.map((b) => ({
        id: bookId(b.key),
        external_id: `demo-${b.key}`,
        title: b.title,
        author: b.author,
        description: b.description,
        page_count: b.pageCount,
        published_year: b.publishedYear,
        cover_url: b.coverUrl,
      }))
    ),
    members: people.map((p) => ({ user_id: p.id, is_admin: p.isAdmin })),
    themes: [...catalog.months.map((m) => m.theme), ...catalog.themeIdeas].map(
      (theme) => ({
        id: themeId(theme.name),
        name: theme.name,
        description: theme.description,
        submitted_by: pick(members, `theme-author:${theme.name}`).id,
      })
    ),
    theme_votes: [],
    meetings: [],
    book_options: [],
    voting_preferences: [],
    votes: [],
    ranked_votes: [],
    personal_rankings: [],
  };

  for (const theme of data.themes) {
    for (const member of members) {
      if (chance(`theme-vote:${theme.name}:${member.key}`) < 0.35) {
        data.theme_votes.push({ theme_id: theme.id, user_id: member.id });
      }
    }
  }

  // Rotate through the catalog one month at a time.
  const monthIndex = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const monthAt = (position: number) =>
    catalog.months[(monthIndex + position) % catalog.months.length];

  const finalizedPicks: { bookKey: string; meetingDate: string }[] = [];

  for (let position = 0; position <= PAST_MEETINGS + 1; position++) {
    const month = monthAt(position);
    const stage: Stage =
      position < PAST_MEETINGS
        ? "finalized"
        : position === PAST_MEETINGS
          ? "voting"
          : "nominating";
    // 0 is the voting meeting; past ones are negative.
    const cycle = position - PAST_MEETINGS;
    const meetingDay = NEXT_MEETING_IN_DAYS + cycle * MEETING_INTERVAL_DAYS;
    const meetingId = demoId(`meeting:${month.key}`);

    const nominations = nominationsFor(month, stage, members);
    for (const n of nominations) {
      data.book_options.push({
        id: n.optionId,
        meeting_id: meetingId,
        book_id: bookId(n.book.key),
        added_by: n.nominatorId,
        nomination_note: n.book.note ?? null,
      });
    }

    let selectedBookId: string | null = null;
    if (stage !== "nominating") {
      // Everyone voted on past meetings; most members (not the visitor)
      // have voted on the open one.
      const voters =
        stage === "finalized"
          ? people
          : [...members]
              .sort(
                (a, b) =>
                  chance(`turnout:${month.key}:${a.key}`) -
                  chance(`turnout:${month.key}:${b.key}`)
              )
              .slice(0, Math.ceil((members.length * 2) / 3));
      const optionIdByBook = new Map(
        nominations.map((n) => [n.book.key, n.optionId])
      );

      for (const voter of voters) {
        const preferred = nominations
          .map((n) => n.book.key)
          .sort(byTaste(voter.key))
          .map((key) => optionIdByBook.get(key)!);
        const ranked = chance(`method:${month.key}:${voter.key}`) < 0.4;
        data.voting_preferences.push({
          meeting_id: meetingId,
          user_id: voter.id,
          voting_method: ranked ? "ranked" : "approval",
        });
        if (ranked) {
          const count =
            chance(`ranked-count:${month.key}:${voter.key}`) < 0.5
              ? preferred.length
              : 2;
          preferred.slice(0, count).forEach((optionId, i) =>
            data.ranked_votes.push({
              meeting_id: meetingId,
              user_id: voter.id,
              book_option_id: optionId,
              rank: i + 1,
            })
          );
        } else {
          const count =
            chance(`approval-count:${month.key}:${voter.key}`) < 0.5 ? 1 : 2;
          for (const optionId of preferred.slice(0, count)) {
            data.votes.push({ book_option_id: optionId, user_id: voter.id });
          }
        }
      }

      if (stage === "finalized") {
        const winner = tallyWinner(data, meetingId, memberIds);
        const book = nominations.find((n) => n.optionId === winner)!.book;
        selectedBookId = bookId(book.key);
        finalizedPicks.push({
          bookKey: book.key,
          meetingDate: day(meetingDay),
        });
      }
    }

    const schedule = {
      finalized: { nominations: meetingDay - 24, voting: meetingDay - 4 },
      voting: { nominations: -5, voting: 5 },
      nominating: { nominations: 20, voting: 34 },
    }[stage];
    data.meetings.push({
      id: meetingId,
      meeting_date: day(meetingDay),
      nomination_deadline: day(schedule.nominations),
      voting_deadline: day(schedule.voting),
      theme_id: themeId(month.theme.name),
      is_finalized: stage === "finalized",
      finalized_at: stage === "finalized" ? day(meetingDay - 3) : null,
      finalized_by: stage === "finalized" ? founder.id : null,
      selected_book_id: selectedBookId,
      details: pick(catalog.meetingDetails, `details:${month.key}`) ?? null,
      tally_rules: CURRENT_TALLY_RULES,
    });
  }

  // Each person ranks the books the club read each year. Members skip the
  // odd one; the visitor has read everything, so their list is full.
  const years = Map.groupBy(finalizedPicks, (p) => getUtcYear(p.meetingDate));
  for (const [year, picks] of years) {
    for (const person of people) {
      const keys = picks.map((p) => p.bookKey);
      const unread = new Set(
        person.id === DEMO_VISITOR_ID || keys.length < 2
          ? []
          : keys.filter((k) => chance(`unread:${person.key}:${k}`) < 0.12)
      );
      const ranked = keys
        .filter((k) => !unread.has(k))
        .sort(byTaste(person.key));
      ranked.forEach((key, i) =>
        data.personal_rankings.push({
          user_id: person.id,
          book_id: bookId(key),
          year,
          rank: i + 1,
        })
      );
      for (const key of unread) {
        data.personal_rankings.push({
          user_id: person.id,
          book_id: bookId(key),
          year,
          rank: null,
        });
      }
    }
  }

  return data;
}

/**
 * Who nominated what: each book by a different member, starting at one
 * picked per month. The meeting still open for nominations has only its
 * first two, so the rest of the catalog's books for it are unused.
 */
function nominationsFor(
  month: DemoMonth,
  stage: Stage,
  members: readonly { id: string; key: string }[]
) {
  const books = stage === "nominating" ? month.books.slice(0, 2) : month.books;
  const start = Math.floor(chance(`nominators:${month.key}`) * members.length);
  return books.map((book, i) => ({
    book,
    optionId: demoId(`option:${month.key}:${book.key}`),
    nominatorId: members[(start + i) % members.length].id,
  }));
}

/** The winning option, counted exactly as the results page counts it. */
function tallyWinner(
  data: DemoClubData,
  meetingId: string,
  memberIds: ReadonlySet<string>
): string {
  const optionIds = data.book_options
    .filter((o) => o.meeting_id === meetingId)
    .map((o) => o.id)
    // The server reads options ordered by id.
    .sort();
  const options = new Set(optionIds);
  const { approvalBallots, rankedBallots } = buildMeetingBallots({
    approvalVotes: data.votes.filter((v) => options.has(v.book_option_id)),
    rankedVotes: data.ranked_votes.filter((v) => v.meeting_id === meetingId),
    preferences: data.voting_preferences.filter(
      (p) => p.meeting_id === meetingId
    ),
    memberIds,
  });
  const { winner } = runHybridIRV(
    optionIds,
    approvalBallots,
    rankedBallots,
    seedFromString(meetingId),
    CURRENT_TALLY_RULES
  );
  if (!winner) throw new Error(`Demo meeting ${meetingId} has no winner`);
  return winner;
}
