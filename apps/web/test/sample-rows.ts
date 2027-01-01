import type { SampleTables } from "./counting-db";

/** Real-looking ids: contracts reject anything that isn't a row id. */
const sampleId = (kind: number, n = 1) =>
  `${String(kind).repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const ME = sampleId(1);
export const CLUB = sampleId(2);
export const BOOK = sampleId(3);
export const MEETING = sampleId(4);

export type SamplePhase = "nominating" | "voting" | "closed" | "finalized";

const PAST = "2026-03-01T12:00:00Z";
const FUTURE = "2999-01-01T12:00:00Z";

const SCHEDULES: Record<SamplePhase, object> = {
  nominating: { nomination_deadline: FUTURE, voting_deadline: FUTURE },
  voting: { nomination_deadline: PAST, voting_deadline: FUTURE },
  closed: { nomination_deadline: PAST, voting_deadline: PAST },
  finalized: { nomination_deadline: PAST, voting_deadline: PAST },
};

/**
 * `size` rows for every table a page reads, with the viewer an admin of the
 * club (admins see the most, so their pages ask for the most). Joined rows
 * are nested the way `select()` returns them.
 */
export function sampleTables(size: number, phase: SamplePhase): SampleTables {
  const rows = <T extends object>(row: (n: number) => T): T[] =>
    Array.from({ length: size }, (_, i) => row(i + 1));

  const user = (n: number) => ({
    id: sampleId(1, n),
    name: `Reader ${n}`,
    email: `reader${n}@example.test`,
    avatar_url: null,
    is_super_admin: n === 1,
    email_unverified: false,
  });
  const club = {
    id: CLUB,
    name: "Page Turners",
    description: null,
    created_at: PAST,
    join_policy: "request",
    notify_nominations: true,
    notify_voting: true,
    notify_meetings: true,
  };
  const book = (n: number) => ({
    id: sampleId(3, n),
    title: `Book ${n}`,
    author: `Author ${n}`,
    cover_url: null,
    description: null,
    page_count: 300,
    published_year: 2020,
  });
  const vote = (n: number) => ({
    user_id: sampleId(1, n),
    book_option_id: sampleId(5, n),
    rank: n,
    created_at: PAST,
    voting_method: "approval",
  });
  const option = (n: number) => ({
    id: sampleId(5, n),
    added_by: sampleId(1, n),
    created_at: PAST,
    description_override: null,
    page_count_override: null,
    nomination_note: null,
    nominator: user(n),
    books: book(n),
    votes: rows(vote),
  });
  const meeting = (n: number) => ({
    id: sampleId(4, n),
    book_club_id: CLUB,
    meeting_date: PAST,
    ...SCHEDULES[phase],
    is_finalized: phase === "finalized",
    details: null,
    tally_rules: 2,
    selected_book_id: phase === "finalized" ? sampleId(3, n) : null,
    selected_book: phase === "finalized" ? book(n) : null,
    picked: phase === "finalized" ? book(n) : null,
    books: phase === "finalized" ? book(n) : null,
    book_clubs: club,
    themes: { id: sampleId(6, n), name: `Theme ${n}`, submitted_by: ME },
    book_options: rows(option),
    meeting_ranked_votes: [],
    meeting_voting_preferences: rows(vote),
  });

  return {
    users: rows(user),
    book_clubs: rows((n) => ({
      ...club,
      id: sampleId(2, n),
      members: [{ count: size }],
    })),
    members: rows((n) => ({
      user_id: sampleId(1, n),
      book_club_id: CLUB,
      is_admin: n === 1,
      joined_at: PAST,
      users: user(n),
      book_clubs: club,
    })),
    join_requests: rows((n) => ({
      book_club_id: sampleId(2, n),
      status: "pending",
      message: null,
      created_at: PAST,
      decided_at: null,
      users: user(n),
    })),
    invite_links: rows((n) => ({
      id: sampleId(7, n),
      code: "seedInviteCode00000000",
      is_active: true,
      expires_at: null,
      book_clubs: club,
    })),
    books: rows(book),
    meetings: rows(meeting),
    book_options: rows(option),
    votes: rows(vote),
    meeting_ranked_votes: rows(vote),
    meeting_voting_preferences: rows(vote),
    themes: rows((n) => ({
      id: sampleId(6, n),
      name: `Theme ${n}`,
      description: null,
      created_at: PAST,
      starter_key: null,
      submitted_by: ME,
      users: user(1),
      theme_votes: rows((v) => ({ user_id: sampleId(1, v), interested: true })),
      meetings: rows(meeting),
    })),
    personal_rankings: rows((n) => ({
      user_id: sampleId(1, n),
      book_id: sampleId(3, n),
      year: 2026,
      rank: 1,
      books: book(n),
      users: user(n),
    })),
    notification_opt_outs: rows(() => ({ category: "bookPicked" })),
    user_blocks: rows((n) => ({ blocked_id: sampleId(7, n), users: user(n) })),
    reports: rows((n) => ({
      id: sampleId(9, n),
      created_at: PAST,
      kind: "theme",
      content: `Theme ${n}`,
      reason: "spam",
      details: null,
      reporter: user(n),
      reported: user(1),
      book_clubs: club,
    })),
    year_reviews: [{ published_at: PAST, award_settings: {} }],
    user_libraries: rows((n) => ({ library_key: `library${n}`, name: "L" })),
    oauth_grants: rows((n) => ({
      id: sampleId(8, n),
      scope: "read",
      redirect_uri: "https://app.example.test/callback",
      created_at: PAST,
      last_used_at: PAST,
      oauth_clients: { client_name: "App" },
    })),
  };
}
