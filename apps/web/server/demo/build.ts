import {
  buildMeetingBallots,
  seedFromString,
  type VotingMethod,
} from "@readers-choice/core/meeting-ballots";
import { seededRandom } from "@readers-choice/core/seeded-random";
import { getUtcYear } from "@readers-choice/core/utc-year";
import {
  CURRENT_TALLY_RULES,
  runHybridIRV,
  type TallyRules,
} from "@readers-choice/core/voting-algorithm";
import {
  PAST_MEETINGS,
  WINDOW_MEETINGS,
  type DemoCatalog,
  type DemoMonth,
} from "./catalog";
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
  return seededRandom(seedFromString(key))();
}

function pick<T>(items: readonly T[], key: string): T {
  return items[Math.floor(chance(key) * items.length)];
}

const bookId = (bookKey: string) => demoId(`book:${bookKey}`);
const themeId = (name: string) => demoId(`theme:${name}`);

/** How much a person likes a book: their ballots and rankings follow it. */
const byTaste = (personKey: string) => (a: string, b: string) =>
  chance(`taste:${personKey}:${b}`) - chance(`taste:${personKey}:${a}`);

interface Person {
  key: string;
  id: string;
  name: string;
  isAdmin: boolean;
}

interface Nomination {
  book: DemoMonth["books"][number];
  optionId: string;
  nominatorId: string;
}

export function buildDemoClub(catalog: DemoCatalog, now: Date): DemoClubData {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const day = (offset: number) =>
    new Date(today + offset * DAY_MS + MEETING_TIME_MS).toISOString();

  const people: Person[] = [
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

  const themes = [
    ...catalog.months.map((m) => m.theme),
    ...catalog.themeIdeas,
  ].map((theme) => ({
    id: themeId(theme.name),
    name: theme.name,
    description: theme.description,
    submitted_by: pick(members, `theme-author:${theme.name}`).id,
  }));

  // Rotate through the catalog one month at a time.
  const monthIndex = now.getUTCFullYear() * 12 + now.getUTCMonth();
  const meetings = Array.from({ length: WINDOW_MEETINGS }, (_, position) =>
    buildMeeting({
      month: catalog.months[(monthIndex + position) % catalog.months.length],
      cycle: position - PAST_MEETINGS,
      details: catalog.meetingDetails,
      people,
      members,
      founderId: founder.id,
      day,
    })
  );

  return {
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
    themes,
    theme_votes: themes.flatMap((theme) =>
      members
        .filter((m) => chance(`theme-vote:${theme.name}:${m.key}`) < 0.35)
        .map((m) => ({ theme_id: theme.id, user_id: m.id }))
    ),
    meetings: meetings.map((m) => m.meeting),
    book_options: meetings.flatMap((m) => m.options),
    voting_preferences: meetings.flatMap((m) => m.ballots.voting_preferences),
    votes: meetings.flatMap((m) => m.ballots.votes),
    ranked_votes: meetings.flatMap((m) => m.ballots.ranked_votes),
    personal_rankings: rankPicks(
      meetings.flatMap((m) => m.pick ?? []),
      people
    ),
  };
}

function stageOf(cycle: number): Stage {
  if (cycle < 0) return "finalized";
  return cycle === 0 ? "voting" : "nominating";
}

/** One meeting's rows. `cycle` is 0 for the voting meeting, negative before it. */
function buildMeeting({
  month,
  cycle,
  details,
  people,
  members,
  founderId,
  day,
}: {
  month: DemoMonth;
  cycle: number;
  details: DemoCatalog["meetingDetails"];
  /** Everyone, including the visitor. */
  people: readonly Person[];
  members: readonly Person[];
  founderId: string;
  /** A timestamp this many days from today. */
  day: (offset: number) => string;
}) {
  const stage = stageOf(cycle);
  const finalized = stage === "finalized";
  const meetingId = demoId(`meeting:${month.key}`);
  const meetingDay = NEXT_MEETING_IN_DAYS + cycle * MEETING_INTERVAL_DAYS;
  const schedule = {
    finalized: { nominations: meetingDay - 24, voting: meetingDay - 4 },
    voting: { nominations: -5, voting: 5 },
    nominating: { nominations: 20, voting: 34 },
  }[stage];

  const nominations = nominationsFor(month, stage, members);
  const ballots = castBallots(
    meetingId,
    month.key,
    votersFor(stage, month.key, people, members),
    nominations
  );
  const pickedKey = finalized
    ? tallyWinner(meetingId, nominations, ballots, people)
    : null;

  return {
    meeting: {
      id: meetingId,
      meeting_date: day(meetingDay),
      nomination_deadline: day(schedule.nominations),
      voting_deadline: day(schedule.voting),
      theme_id: themeId(month.theme.name),
      is_finalized: finalized,
      finalized_at: finalized ? day(meetingDay - 3) : null,
      finalized_by: finalized ? founderId : null,
      selected_book_id: pickedKey && bookId(pickedKey),
      details: pick(details, `details:${month.key}`) ?? null,
      tally_rules: CURRENT_TALLY_RULES,
    },
    options: nominations.map((n) => ({
      id: n.optionId,
      meeting_id: meetingId,
      book_id: bookId(n.book.key),
      added_by: n.nominatorId,
      nomination_note: n.book.note ?? null,
    })),
    ballots,
    pick: pickedKey
      ? {
          bookKey: pickedKey,
          year: getUtcYear(day(meetingDay)),
        }
      : null,
  };
}

/**
 * Everyone voted on past meetings; most members (not the visitor) have voted
 * on the open one.
 */
function votersFor(
  stage: Stage,
  monthKey: string,
  people: readonly Person[],
  members: readonly Person[]
): readonly Person[] {
  if (stage === "nominating") return [];
  if (stage === "finalized") return people;
  const turnout = (p: Person) => chance(`turnout:${monthKey}:${p.key}`);
  return [...members]
    .sort((a, b) => turnout(a) - turnout(b))
    .slice(0, Math.ceil((members.length * 2) / 3));
}

type Ballots = Pick<
  DemoClubData,
  "voting_preferences" | "votes" | "ranked_votes"
>;

/** Each voter's ballot, approval or ranked, from what they like best. */
function castBallots(
  meetingId: string,
  monthKey: string,
  voters: readonly Person[],
  nominations: readonly Nomination[]
): Ballots {
  const ballots: Ballots = {
    voting_preferences: [],
    votes: [],
    ranked_votes: [],
  };
  for (const voter of voters) {
    const likes = byTaste(voter.key);
    const preferred = [...nominations]
      .sort((a, b) => likes(a.book.key, b.book.key))
      .map((n) => n.optionId);
    const roll = (what: string) => chance(`${what}:${monthKey}:${voter.key}`);
    const ranked = roll("method") < 0.4;
    ballots.voting_preferences.push({
      meeting_id: meetingId,
      user_id: voter.id,
      voting_method: ranked ? "ranked" : "approval",
    });
    if (ranked) {
      const length = roll("ranked-count") < 0.5 ? preferred.length : 2;
      ballots.ranked_votes.push(
        ...preferred.slice(0, length).map((optionId, i) => ({
          meeting_id: meetingId,
          user_id: voter.id,
          book_option_id: optionId,
          rank: i + 1,
        }))
      );
    } else {
      const length = roll("approval-count") < 0.5 ? 1 : 2;
      ballots.votes.push(
        ...preferred
          .slice(0, length)
          .map((optionId) => ({ book_option_id: optionId, user_id: voter.id }))
      );
    }
  }
  return ballots;
}

/**
 * Each person ranks the books the club read each year. Members skip the odd
 * one; the visitor has read everything, so their list is full.
 */
function rankPicks(
  picks: readonly { bookKey: string; year: number }[],
  people: readonly Person[]
): DemoClubData["personal_rankings"] {
  const years = [...Map.groupBy(picks, (p) => p.year)];
  return years.flatMap(([year, yearPicks]) =>
    people.flatMap((person) => {
      const keys = yearPicks.map((p) => p.bookKey);
      const readsAll = person.id === DEMO_VISITOR_ID || keys.length < 2;
      const isUnread = (key: string) =>
        !readsAll && chance(`unread:${person.key}:${key}`) < 0.12;
      const row = (key: string, rank: number | null) => ({
        user_id: person.id,
        book_id: bookId(key),
        year,
        rank,
      });
      return [
        ...keys
          .filter((key) => !isUnread(key))
          .sort(byTaste(person.key))
          .map((key, i) => row(key, i + 1)),
        ...keys.filter(isUnread).map((key) => row(key, null)),
      ];
    })
  );
}

/**
 * Who nominated what: each book by a different member, starting at one
 * picked per month. The meeting still open for nominations has only its
 * first two, so the rest of the catalog's books for it are unused.
 */
function nominationsFor(
  month: DemoMonth,
  stage: Stage,
  members: readonly Person[]
): Nomination[] {
  const books = stage === "nominating" ? month.books.slice(0, 2) : month.books;
  const start = Math.floor(chance(`nominators:${month.key}`) * members.length);
  return books.map((book, i) => ({
    book,
    optionId: demoId(`option:${month.key}:${book.key}`),
    nominatorId: members[(start + i) % members.length].id,
  }));
}

/** The winning book's key, counted exactly as the results page counts it. */
function tallyWinner(
  meetingId: string,
  nominations: readonly Nomination[],
  ballots: Ballots,
  people: readonly Person[]
): string {
  const { approvalBallots, rankedBallots } = buildMeetingBallots({
    approvalVotes: ballots.votes,
    rankedVotes: ballots.ranked_votes,
    preferences: ballots.voting_preferences,
    memberIds: new Set(people.map((p) => p.id)),
  });
  const { winner } = runHybridIRV(
    // The server reads options ordered by id.
    nominations.map((n) => n.optionId).sort(),
    approvalBallots,
    rankedBallots,
    seedFromString(meetingId),
    CURRENT_TALLY_RULES
  );
  const picked = nominations.find((n) => n.optionId === winner);
  if (!picked) throw new Error(`Demo meeting ${meetingId} has no winner`);
  return picked.book.key;
}
