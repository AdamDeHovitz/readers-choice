import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { JOIN_REQUEST_COOLDOWN_DAYS } from "@readers-choice/core/join-policy";
import { loadPageData } from "@/app/_operations/page-data";
import { getClubMembers } from "@/server/operations/clubs";
import { getViewer } from "@/server/viewer";
import { MemberList } from "@/components/book-clubs/member-list";
import { ClubNotificationsSetting } from "@/components/book-clubs/club-notifications-setting";
import { InviteLinkDialog } from "@/components/book-clubs/invite-link-dialog";
import { JoinPolicySetting } from "@/components/book-clubs/join-policy-setting";
import { JoinRequestList } from "@/components/book-clubs/join-request-list";
import { ReportDialog } from "@/components/moderation/report-dialog";
import { PageHeader, Section } from "@/components/ui/page-header";
import { count } from "@readers-choice/core/plural";

export const metadata: Metadata = { title: "Members" };

export default async function MembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [viewer, { id: bookClubId }] = await Promise.all([getViewer(), params]);
  if (!viewer) {
    redirect("/login");
  }

  const { club, members, admin } = await loadPageData(
    getClubMembers,
    { bookClubId },
    // Visitors get the club page, which shows how to join.
    { onRefused: () => redirect(`/book-clubs/${bookClubId}`) }
  );
  const requests = admin?.requests ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Members"
        description={count(members.length, "member")}
        actions={
          admin && (
            <InviteLinkDialog
              bookClubId={bookClubId}
              bookClubName={club.name}
            />
          )
        }
      />
      {requests.length > 0 && (
        <Section
          title="Requests to join"
          description={`Declined requesters aren't notified, and can ask again after ${JOIN_REQUEST_COOLDOWN_DAYS} days.`}
        >
          <JoinRequestList bookClubId={bookClubId} requests={requests} />
        </Section>
      )}
      <MemberList
        members={members}
        currentUserId={viewer.userId}
        currentUserIsAdmin={admin !== null}
        inviteActive={admin?.inviteActive ?? false}
        bookClubId={bookClubId}
      />
      {admin && (
        <Section title="Who can join">
          <JoinPolicySetting
            bookClubId={bookClubId}
            joinPolicy={admin.joinPolicy}
            pendingRequestCount={requests.length}
          />
        </Section>
      )}
      {admin && (
        <Section
          title="Club notifications"
          description="Sent to members who use the iPhone app. Each person can also turn theirs off in the app's Settings."
        >
          <ClubNotificationsSetting
            bookClubId={bookClubId}
            enabled={admin.notifications}
          />
        </Section>
      )}
      <ReportDialog
        target={{ kind: "club", bookClubId }}
        what="this club"
        label="Report this club"
      />
    </div>
  );
}
