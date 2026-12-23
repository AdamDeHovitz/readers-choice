import { CalendarDaysIcon, ClockIcon } from "lucide-react";
import { MeetingStatusBadge } from "@/components/meetings/meeting-status-badge";
import { PageHeader, Section } from "@/components/ui/page-header";
import { LocalDate } from "@/components/ui/local-date";
import { EditMeetingDialog } from "@/components/meetings/edit-meeting-dialog";
import { DeleteMeetingButton } from "@/components/meetings/delete-meeting-button";
import { BookOptionsList } from "@/components/meetings/book-options-list";
import { NominationForm } from "@/components/nominations/nomination-form";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import {
  BookAvailability,
  BookAvailabilityFallback,
} from "@/components/libraries/book-availability";
import { getMeetingPhase } from "@readers-choice/core/meeting-schedule";
import { loadPageData } from "@/app/_operations/page-data";
import { getMyLibraries } from "@/server/libraries";
import { getViewer } from "@/server/viewer";
import { getMeeting } from "@/server/operations/meetings";
import { calculateMeetingResults } from "@/server/voting";

export default async function MeetingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);
  if (!viewer) {
    redirect("/login");
  }

  // Only shown while voting is open, but started now so the ballot needn't
  // wait. A failure matters only if they're shown, where they're awaited.
  const myLibraries = getMyLibraries(viewer);
  myLibraries.catch(() => {});

  const meeting = await loadPageData(
    getMeeting,
    { meetingId: id },
    { onRefused: () => redirect("/dashboard") }
  );

  const { nominationDeadline, votingDeadline } = meeting;

  // Same deadline rules the server actions enforce.
  const phase = getMeetingPhase(meeting);
  const nominationsOpen = phase === "nominating";
  const votingOpen = phase === "voting";

  const libraries = votingOpen ? await myLibraries : [];

  // Once voting closes, show results until an admin finalizes.
  const votingResults =
    phase === "awaiting_finalization"
      ? await calculateMeetingResults(viewer.db, id, viewer.userId)
      : null;

  // Library availability streams in per book, so slow lookups never hold up
  // the ballot. With no libraries chosen, each book offers to set them up.
  const availability: Record<string, ReactNode> | undefined = votingOpen
    ? Object.fromEntries(
        meeting.nominations.map((option) => [
          option.id,
          <Suspense key={option.id} fallback={<BookAvailabilityFallback />}>
            <BookAvailability
              title={option.book.title}
              author={option.book.author}
              libraries={libraries}
            />
          </Suspense>,
        ])
      )
    : undefined;

  const title = meeting.theme ? (
    meeting.theme.name
  ) : (
    <>
      Meeting of <LocalDate iso={meeting.meetingDate} format="date" />
    </>
  );

  return (
    <div className="space-y-8">
      <div>
        <PageHeader
          className="mb-0"
          eyebrow={<MeetingStatusBadge meeting={meeting} />}
          title={title}
          description={
            <>
              <p className="flex items-center gap-2">
                <CalendarDaysIcon className="size-4 shrink-0" aria-hidden />
                <LocalDate iso={meeting.meetingDate} format="meeting" />
              </p>
              {nominationsOpen && nominationDeadline && (
                <p className="flex items-center gap-2">
                  <ClockIcon className="size-4 shrink-0" aria-hidden />
                  Nominations close{" "}
                  <LocalDate iso={nominationDeadline} format="deadline" />
                </p>
              )}
              {votingOpen && votingDeadline && (
                <p className="flex items-center gap-2">
                  <ClockIcon className="size-4 shrink-0" aria-hidden />
                  Voting closes{" "}
                  <LocalDate iso={votingDeadline} format="deadline" />
                </p>
              )}
            </>
          }
          actions={
            meeting.canManage && (
              <div className="flex gap-2">
                <EditMeetingDialog
                  meetingId={meeting.id}
                  bookClubId={meeting.club.id}
                  currentDate={meeting.meetingDate}
                  currentNominationDeadline={meeting.nominationDeadline || null}
                  currentVotingDeadline={meeting.votingDeadline || null}
                  currentTheme={meeting.theme?.name || null}
                  currentDetails={meeting.details || null}
                  currentBook={meeting.selectedBook || null}
                />
                <DeleteMeetingButton
                  meetingId={meeting.id}
                  bookClubId={meeting.club.id}
                  meetingName={meeting.theme?.name}
                />
              </div>
            )
          }
        />
        {meeting.details && (
          <blockquote className="bg-card border-border mt-4 rounded-2xl border p-4 text-sm">
            <p className="text-foreground mb-1 font-bold">From the host</p>
            <p className="text-dark-700 whitespace-pre-wrap">
              {meeting.details}
            </p>
          </blockquote>
        )}
      </div>

      {/* Nomination Form - Only show during nomination phase */}
      {nominationsOpen && (
        <Section
          title="Nominate a book"
          description="Search for a book and optionally add a note about why you picked it."
        >
          <NominationForm
            meetingId={meeting.id}
            existingNominations={meeting.nominations}
          />
        </Section>
      )}

      {/* Book Options - Show during voting, after voting closes, or after finalized */}
      {(votingOpen || !nominationsOpen || meeting.isFinalized) &&
        meeting.nominations.length > 0 && (
          <Section
            title={
              votingOpen
                ? "Vote for a book"
                : meeting.isFinalized
                  ? "Book options"
                  : "Voting results"
            }
            description={`${meeting.nominations.length} ${meeting.nominations.length === 1 ? "book" : "books"}`}
          >
            <BookOptionsList
              bookOptions={meeting.nominations}
              isFinalized={meeting.isFinalized}
              selectedBookId={meeting.selectedBook?.id ?? null}
              currentUserIsAdmin={meeting.canManage}
              meetingId={meeting.id}
              isVotingOpen={votingOpen}
              userVotingMethod={meeting.ballot.method}
              userRanking={meeting.ballot.ranking}
              votingResults={votingResults}
              availability={availability}
            />
          </Section>
        )}
    </div>
  );
}
