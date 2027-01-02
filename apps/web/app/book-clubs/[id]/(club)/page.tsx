import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LockIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { clubSetup } from "@readers-choice/core/club-setup";
import { clubHomeMeetings } from "@readers-choice/core/meeting-schedule";
import { loadPageData } from "@/app/_operations/page-data";
import { getBookClubDetails, type BookClubDetails } from "@/server/clubs";
import { getViewerJoinRequest } from "@/server/join-requests";
import { listClubMeetings } from "@/server/operations/meetings";
import { getThemeDeck } from "@/server/operations/themes";
import { getViewer, type Viewer } from "@/server/viewer";
import { AboutBook } from "@/components/book-clubs/about-book";
import { ClubSetupCard } from "@/components/book-clubs/club-setup-card";
import { JoinClubPanel } from "@/components/book-clubs/join-club-panel";
import { LastRead } from "@/components/book-clubs/last-read";
import { OtherMeetingLink } from "@/components/book-clubs/other-meeting-link";
import { UpNextCard } from "@/components/book-clubs/up-next-card";
import { ThemesWaitingLink } from "@/components/themes/themes-waiting-link";
import { ReportDialog } from "@/components/moderation/report-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { plural } from "@readers-choice/core/plural";

interface BookClubPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: BookClubPageProps): Promise<Metadata> {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);
  // Cached for the request, so it costs no query of its own.
  const bookClub = await getBookClubDetails(viewer, id);
  return bookClub ? { title: bookClub.name } : {};
}

export default async function BookClubPage({ params }: BookClubPageProps) {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);

  const bookClub = await getBookClubDetails(viewer, id);

  if (!bookClub) {
    redirect("/browse");
  }

  if (!viewer || !bookClub.currentUserIsMember) {
    const count = bookClub.memberCount;
    return (
      <>
        <PageHeader
          title={bookClub.name}
          description={bookClub.description}
          eyebrow={
            <Badge variant="outline">
              <UsersIcon aria-hidden />
              {count} {plural(count, "member")}
            </Badge>
          }
        />
        <VisitorPanel viewer={viewer} bookClub={bookClub} />
        {viewer && (
          <p className="mt-4 text-center">
            <ReportDialog
              target={{ kind: "club", bookClubId: id }}
              what="this club"
              label="Report this club"
            />
          </p>
        )}
      </>
    );
  }

  // Only if membership ended between the two reads: show the join prompt.
  const onRefused = () => redirect(`/book-clubs/${id}`);
  const [{ meetings, club, canSchedule }, { cards }] = await Promise.all([
    loadPageData(listClubMeetings, { bookClubId: id }, { onRefused }),
    loadPageData(getThemeDeck, { bookClubId: id }, { onRefused }),
  ]);
  const { next, others, lastRead } = clubHomeMeetings(meetings);

  const setup = canSchedule
    ? clubSetup({ memberCount: club.memberCount, meetings })
    : null;

  return (
    <div className="space-y-8">
      <h1 className="sr-only">{bookClub.name}</h1>
      {setup && (
        <ClubSetupCard bookClubId={id} bookClubName={club.name} setup={setup} />
      )}
      {(next || !setup) && (
        <UpNextCard
          bookClubId={id}
          meeting={next}
          hasMeetings={meetings.length > 0}
          canManage={canSchedule}
        />
      )}
      {others.length > 0 && (
        <div className="space-y-3">
          {others.map((meeting) => (
            <OtherMeetingLink
              key={meeting.id}
              meeting={meeting}
              canManage={canSchedule}
            />
          ))}
        </div>
      )}
      <ThemesWaitingLink bookClubId={id} cards={cards} />
      {next?.selectedBook && <AboutBook book={next.selectedBook} />}
      {lastRead && <LastRead bookClubId={id} meeting={lastRead} />}
    </div>
  );
}

/** How a visitor (signed out, or not a member) can get into the club. */
async function VisitorPanel({
  viewer,
  bookClub,
}: {
  viewer: Viewer | null;
  bookClub: BookClubDetails;
}) {
  const { joinPolicy } = bookClub;

  if (joinPolicy === "invite_only") {
    return (
      <EmptyState
        icon={<LockIcon />}
        title="Invite required"
        description={`${bookClub.name} is invite-only. Ask a member for an invite link to join and see meetings, vote on books, and take part.`}
        action={!viewer && <SignInButton bookClubId={bookClub.id} />}
      />
    );
  }

  if (!viewer) {
    return (
      <EmptyState
        icon={<UserPlusIcon />}
        title={
          joinPolicy === "open"
            ? `Join ${bookClub.name}`
            : `Ask to join ${bookClub.name}`
        }
        description="Sign in to nominate books, vote on what the club reads next, and rank your favorites."
        action={<SignInButton bookClubId={bookClub.id} />}
      />
    );
  }

  return (
    <JoinClubPanel
      bookClubId={bookClub.id}
      bookClubName={bookClub.name}
      joinPolicy={joinPolicy}
      request={await getViewerJoinRequest(
        viewer.db,
        bookClub.id,
        viewer.userId
      )}
    />
  );
}

function SignInButton({ bookClubId }: { bookClubId: string }) {
  return (
    <Button asChild>
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(`/book-clubs/${bookClubId}`)}`}
      >
        Sign in
      </Link>
    </Button>
  );
}
