import "server-only";
import type { PushData } from "@readers-choice/contract/push-data";
import { formatDate } from "@readers-choice/core/date-format";
import {
  getMeetingPhase,
  isMeetingOver,
} from "@readers-choice/core/meeting-schedule";
import type { NotificationKind } from "@readers-choice/core/notifications";
import type { Db } from "../db";
import { consumeRateLimit, type RateLimitRule } from "../rate-limit";

/** Something that just happened, for `ctx.notify`. */
export type NotificationEvent =
  | { kind: "meetingScheduled"; meetingId: string }
  | { kind: "bookPicked"; meetingId: string }
  | { kind: "meetingMoved"; meetingId: string }
  /** The viewer asked to join. */
  | { kind: "joinRequested"; bookClubId: string }
  | { kind: "joinApproved"; bookClubId: string; userIds: string[] };

/** A notification, and the people it concerns. */
export interface Notification {
  kind: NotificationKind;
  userIds: string[];
  /** Usually the club's name. */
  title: string;
  /** Dates are in each phone's own time zone, and left out without one. */
  body: (timeZone: string | null) => string;
  data: PushData;
}

/** Work out what to say about an event, and to whom. Null for nothing. */
export async function describeEvent(
  db: Db,
  actorId: string,
  event: NotificationEvent
): Promise<Notification | null> {
  switch (event.kind) {
    case "meetingScheduled":
    case "bookPicked":
    case "meetingMoved":
      return describeMeeting(db, event);
    case "joinRequested":
      return describeJoinRequest(db, actorId, event.bookClubId);
    case "joinApproved":
      return describeApproval(db, event);
  }
}

async function describeMeeting(
  db: Db,
  { kind, meetingId }: Extract<NotificationEvent, { meetingId: string }>
): Promise<Notification | null> {
  const { data: meeting, error } = await db
    .from("meetings")
    .select(
      `meeting_date, nomination_deadline, voting_deadline, is_finalized,
       books:books!meetings_selected_book_id_fkey (title),
       book_clubs!inner (
         id, name, is_demo, notify_nominations, notify_meetings,
         members (user_id)
       )`
    )
    .eq("id", meetingId)
    .maybeSingle();
  if (error) throw error;
  // Admins also fill in meetings that already happened, which isn't news.
  if (!meeting || isMeetingOver({ meetingDate: meeting.meeting_date })) {
    return null;
  }
  const { books: book, book_clubs: club } = meeting;
  if (club.is_demo) return null;

  const phase = getMeetingPhase({
    nominationDeadline: meeting.nomination_deadline,
    votingDeadline: meeting.voting_deadline,
    isFinalized: meeting.is_finalized === true,
  });
  // A meeting without a book takes nominations from the start: one message,
  // under the club's switch for nominations.
  const opensNominations =
    kind === "meetingScheduled" && phase === "nominating";
  if (opensNominations && !club.notify_nominations) return null;
  if (kind === "meetingMoved" && !club.notify_meetings) return null;
  const body = (timeZone: string | null) => {
    const date =
      timeZone && formatDate(meeting.meeting_date, "meeting", timeZone);
    if (kind === "bookPicked") {
      const title = book?.title ?? "a new book";
      return `We're reading ${title}${date ? ` for ${date}` : " next"}.`;
    }
    const reading = book ? ` We're reading ${book.title}.` : "";
    if (kind === "meetingMoved") {
      const moved = date ? `Meeting moved to ${date}` : "A meeting has moved";
      return `${moved}.${reading}`;
    }
    const news = opensNominations
      ? "Nominations are open for a new meeting"
      : "New meeting";
    return `${news}${date ? `: ${date}` : ""}.${reading}`;
  };
  return {
    kind,
    userIds: idsOf(club.members),
    title: club.name,
    body,
    data: { kind, bookClubId: club.id, meetingId },
  };
}

/** Asking, withdrawing and asking again tells the admins once a day. */
const JOIN_REQUEST_LIMIT: RateLimitRule = {
  scope: "notify-join-request",
  limit: 1,
  windowSeconds: 24 * 60 * 60,
};

async function describeJoinRequest(
  db: Db,
  requesterId: string,
  bookClubId: string
): Promise<Notification | null> {
  const [isFirst, club, requester] = await Promise.all([
    consumeRateLimit(db, JOIN_REQUEST_LIMIT, `${bookClubId}:${requesterId}`),
    getClub(db, bookClubId),
    db.from("users").select("name").eq("id", requesterId).maybeSingle(),
  ]);
  if (requester.error) throw requester.error;
  if (!isFirst || !club || !requester.data) return null;
  const { name } = requester.data;
  return {
    kind: "joinRequested",
    userIds: idsOf(club.members.filter((member) => member.is_admin)),
    title: club.name,
    body: () => `${name} asked to join.`,
    data: { kind: "joinRequested", bookClubId },
  };
}

async function describeApproval(
  db: Db,
  { bookClubId, userIds }: Extract<NotificationEvent, { kind: "joinApproved" }>
): Promise<Notification | null> {
  const club = await getClub(db, bookClubId);
  if (!club) return null;
  // Someone may have withdrawn their request just before it was answered.
  const members = new Set(idsOf(club.members));
  return {
    kind: "joinApproved",
    userIds: userIds.filter((id) => members.has(id)),
    title: club.name,
    body: () => "You're in! Your request to join was approved.",
    data: { kind: "joinApproved", bookClubId },
  };
}

const idsOf = (members: { user_id: string | null }[]): string[] =>
  members.flatMap(({ user_id: id }) => (id ? [id] : []));

/** A club and who's in it; null if it's gone, or only a demo. */
async function getClub(db: Db, bookClubId: string) {
  const { data, error } = await db
    .from("book_clubs")
    .select("name, is_demo, members (user_id, is_admin)")
    .eq("id", bookClubId)
    .maybeSingle();
  if (error) throw error;
  return data?.is_demo ? null : data;
}
