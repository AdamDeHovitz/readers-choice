import "server-only";
import type {
  OpenReport,
  ReportTarget,
} from "@readers-choice/contract/moderation";
import type { ReportReason } from "@readers-choice/core/moderation";
import { UserError } from "@readers-choice/core/user-error";
import { requireMember } from "./authz";
import type { Db } from "./db";
import { isUniqueViolation } from "./errors";
import type { Viewer } from "./viewer";

type ReportKind = ReportTarget["kind"];

/** What a report is about: looked up here, so nobody can make up the text. */
interface Reported {
  targetId: string;
  bookClubId: string;
  /** Who wrote it, or the person reported. */
  userId: string | null;
  content: string;
}

const GONE = "That isn't there any more";

const lines = (...texts: (string | null | undefined)[]) =>
  texts.filter(Boolean).join("\n\n");

/** Load what's reported. Throws unless the viewer is able to see it. */
async function loadReported(
  { db, userId }: Viewer,
  target: ReportTarget
): Promise<Reported> {
  switch (target.kind) {
    case "club": {
      const { data, error } = await db
        .from("book_clubs")
        .select("name, description, created_by")
        .eq("id", target.bookClubId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new UserError(GONE);
      return {
        targetId: target.bookClubId,
        bookClubId: target.bookClubId,
        userId: data.created_by,
        content: lines(data.name, data.description),
      };
    }
    case "theme": {
      const { data, error } = await db
        .from("themes")
        .select("name, description, submitted_by, book_club_id")
        .eq("id", target.themeId)
        .maybeSingle();
      if (error) throw error;
      if (!data?.book_club_id) throw new UserError(GONE);
      await requireMember(db, data.book_club_id, userId);
      return {
        targetId: target.themeId,
        bookClubId: data.book_club_id,
        userId: data.submitted_by,
        content: lines(data.name, data.description),
      };
    }
    case "nomination": {
      const { data, error } = await db
        .from("book_options")
        .select("nomination_note, added_by, meetings!inner (book_club_id)")
        .eq("id", target.bookOptionId)
        .maybeSingle();
      if (error) throw error;
      if (!data?.meetings.book_club_id) throw new UserError(GONE);
      await requireMember(db, data.meetings.book_club_id, userId);
      if (!data.nomination_note) throw new UserError(GONE);
      return {
        targetId: target.bookOptionId,
        bookClubId: data.meetings.book_club_id,
        userId: data.added_by,
        content: data.nomination_note,
      };
    }
    case "meeting": {
      const { data, error } = await db
        .from("meetings")
        .select("details, book_club_id")
        .eq("id", target.meetingId)
        .maybeSingle();
      if (error) throw error;
      if (!data?.book_club_id) throw new UserError(GONE);
      await requireMember(db, data.book_club_id, userId);
      if (!data.details) throw new UserError(GONE);
      return {
        targetId: target.meetingId,
        bookClubId: data.book_club_id,
        // We don't record which admin wrote it.
        userId: null,
        content: data.details,
      };
    }
    case "person":
      return loadVisiblePerson({ db, userId }, target);
  }
}

/** Members see who's in their club; its admins also see who's asking to join. */
export async function loadVisiblePerson(
  { db, userId }: Pick<Viewer, "db" | "userId">,
  target: { bookClubId: string; userId: string }
): Promise<Reported> {
  const { bookClubId } = target;
  const { isAdmin } = await requireMember(db, bookClubId, userId);
  const [person, member, request] = await Promise.all([
    db.from("users").select("name").eq("id", target.userId).maybeSingle(),
    db
      .from("members")
      .select("user_id")
      .eq("book_club_id", bookClubId)
      .eq("user_id", target.userId)
      .maybeSingle(),
    db
      .from("join_requests")
      .select("message")
      .eq("book_club_id", bookClubId)
      .eq("user_id", target.userId)
      .eq("status", "pending")
      .maybeSingle(),
  ]);
  const error = person.error ?? member.error ?? request.error;
  if (error) throw error;
  const message = isAdmin ? request.data : null;
  if (!person.data || !(member.data ?? message)) throw new UserError(GONE);
  return {
    targetId: target.userId,
    bookClubId,
    userId: target.userId,
    content: lines(person.data.name, message?.message),
  };
}

export async function fileReport(
  viewer: Viewer,
  target: ReportTarget,
  reason: ReportReason,
  details: string | null
): Promise<void> {
  const reported = await loadReported(viewer, target);
  const latest = {
    content: reported.content,
    reason,
    details,
    reported_user_id: reported.userId,
    book_club_id: reported.bookClubId,
  };
  const { error } = await viewer.db.from("reports").insert({
    ...latest,
    kind: target.kind,
    target_id: reported.targetId,
    reporter_id: viewer.userId,
  });
  if (error && !isUniqueViolation(error)) throw error;
  if (!error) return;
  // They already reported it. Its text may have changed since, so keep this one.
  const { error: updateError } = await viewer.db
    .from("reports")
    .update(latest)
    .eq("reporter_id", viewer.userId)
    .eq("kind", target.kind)
    .eq("target_id", reported.targetId)
    .is("resolved_at", null);
  if (updateError) throw updateError;
}

/** Reports nobody has answered, oldest first. */
export async function getOpenReports(db: Db): Promise<OpenReport[]> {
  const { data, error } = await db
    .from("reports")
    .select(
      `id, created_at, kind, content, reason, details,
       reporter:users!reports_reporter_id_fkey (id, name),
       reported:users!reports_reported_user_id_fkey (id, name, avatar_url, suspended_at),
       book_clubs (id, name)`
    )
    .is("resolved_at", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    // Check constraints hold these to the contract's values.
    kind: row.kind as ReportKind,
    reason: row.reason as ReportReason,
    content: row.content,
    details: row.details,
    reporter: row.reporter,
    reportedUser: row.reported && {
      id: row.reported.id,
      name: row.reported.name,
      avatarUrl: row.reported.avatar_url,
      isSuspended: row.reported.suspended_at !== null,
    },
    club: row.book_clubs,
  }));
}

/** For the link in Settings. No count beats no page, so a failure is only logged. */
export async function countOpenReports(db: Db): Promise<number> {
  const { count, error } = await db
    .from("reports")
    .select("id", { count: "exact", head: true })
    .is("resolved_at", null);
  if (error) console.error("Counting reports failed:", error);
  return count ?? 0;
}

export interface ReportContext {
  id: string;
  kind: ReportKind;
  targetId: string;
  bookClubId: string | null;
}

export async function getReport(
  db: Db,
  reportId: string
): Promise<ReportContext> {
  const { data, error } = await db
    .from("reports")
    .select("id, kind, target_id, book_club_id")
    .eq("id", reportId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new UserError("Report not found");
  return {
    id: data.id,
    kind: data.kind as ReportKind,
    targetId: data.target_id,
    bookClubId: data.book_club_id,
  };
}

/**
 * Erase the text someone reported, and for a person, their name and picture.
 * Clubs, meetings and used themes keep their place with a plain name, so nobody
 * else loses their votes or history. A theme no meeting uses is deleted.
 */
export async function eraseReported(
  db: Db,
  { kind, targetId }: ReportContext
): Promise<void> {
  if (kind === "theme" && !(await isThemeUsed(db, targetId))) {
    const { error } = await db.from("themes").delete().eq("id", targetId);
    if (error) throw error;
    return;
  }
  const erase = () => {
    switch (kind) {
      case "club":
        return db
          .from("book_clubs")
          .update({ name: "Book club", description: null })
          .eq("id", targetId);
      case "theme":
        return (
          db
            .from("themes")
            // Names are unique within a club.
            .update({
              name: `Removed theme ${targetId.slice(-6)}`,
              description: null,
            })
            .eq("id", targetId)
        );
      case "nomination":
        return db
          .from("book_options")
          .update({ nomination_note: null })
          .eq("id", targetId);
      case "meeting":
        return db.from("meetings").update({ details: null }).eq("id", targetId);
      case "person":
        return db
          .from("users")
          .update({
            name: "Reader",
            avatar_url: null,
            profile_removed_at: new Date().toISOString(),
          })
          .eq("id", targetId);
    }
  };
  const { error } = await erase();
  if (error) throw error;
  if (kind !== "person") return;
  const { error: messageError } = await db
    .from("join_requests")
    .update({ message: null })
    .eq("user_id", targetId);
  if (messageError) throw messageError;
}

async function isThemeUsed(db: Db, themeId: string): Promise<boolean> {
  const { count, error } = await db
    .from("meetings")
    .select("id", { count: "exact", head: true })
    .eq("theme_id", themeId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** Answer one report. Others about the same thing may say more, so they stay. */
export async function closeReport(
  db: Db,
  reportId: string,
  resolution: "dismissed" | "removed",
  resolvedBy: string
): Promise<void> {
  const { error } = await db
    .from("reports")
    .update({
      resolved_at: new Date().toISOString(),
      resolved_by: resolvedBy,
      resolution,
    })
    .eq("id", reportId)
    .is("resolved_at", null);
  if (error) throw error;
}
