import { AppShell } from "@/components/shell/app-shell";
import { countPendingJoinRequestsForMeeting } from "@/server/join-requests";
import { getMeetingDetails } from "@/server/meetings";
import { isDemoVisitor } from "@/server/demo/guard";
import { getViewer } from "@/server/viewer";

/** A meeting sits inside its club's shell, under the Schedule tab. */
export default async function MeetingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const [viewer, { id }] = await Promise.all([getViewer(), params]);
  // The page redirects visitors who can't see this meeting.
  if (!viewer) return children;
  // Counted alongside, so an admin's page doesn't wait on the badge.
  const [meeting, joinRequestCount] = await Promise.all([
    getMeetingDetails(viewer, id),
    countPendingJoinRequestsForMeeting(viewer.db, id),
  ]);
  if (!meeting) return children;

  const clubId = meeting.club.id;
  const pendingJoinRequests = meeting.canManage ? joinRequestCount : 0;
  return (
    <AppShell
      title={meeting.club.name}
      back={{ href: `/book-clubs/${clubId}/schedule`, label: "Schedule" }}
      userName={viewer.name}
      isDemo={isDemoVisitor(viewer.userId)}
      section={{
        kind: "club",
        clubId,
        activeTab: "schedule",
        pendingJoinRequests,
      }}
    >
      {children}
    </AppShell>
  );
}
