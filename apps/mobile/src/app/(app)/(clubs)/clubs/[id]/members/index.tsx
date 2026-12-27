import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { removeMember } from "@readers-choice/contract/clubs";
import { useOperationMutation } from "@/api/queries";
import { useSession } from "@/auth";
import { Alert } from "@/components/alert";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { ClubNotificationsSetting } from "@/features/members/club-notifications-setting";
import { JoinPolicySetting } from "@/features/members/join-policy-setting";
import { JoinRequestRow } from "@/features/members/join-request-row";
import { MemberRows } from "@/features/members/member-rows";
import { useClubMembers } from "@/features/members/use-club-members";
import { confirm } from "@/lib/confirm";
import { useReport } from "@/lib/report";
import { colors, space } from "@/theme";
import { count } from "@readers-choice/core/plural";

/** Who's in a club (clubs.members). Admins let people in and choose who can join. */
export default function ClubMembers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const session = useSession();
  const query = useClubMembers();
  const refreshControl = useRefreshControl(query);
  const leave = useOperationMutation(removeMember);
  const report = useReport();
  // Once out, the club won't load, which isn't news on the way out.
  const leaving = leave.isPending || leave.isSuccess;
  const { members = [], admin, club } = query.data ?? {};

  async function handleLeave() {
    if (session.status !== "signedIn" || !club) return;
    const sure = await confirm({
      title: `Leave ${club.name}?`,
      message: "You'll lose access to its meetings and votes.",
      confirmLabel: "Leave",
    });
    if (!sure) return;
    leave.mutate(
      { bookClubId: id, userId: session.user.id },
      { onSuccess: () => router.dismissAll() }
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          unstable_headerRightItems: admin
            ? () => [
                {
                  type: "button",
                  label: "Invite people",
                  accessibilityLabel: "Invite people",
                  icon: { type: "sfSymbol", name: "person.badge.plus" },
                  onPress: () =>
                    router.push({
                      pathname: "/clubs/[id]/invite",
                      params: { id },
                    }),
                },
              ]
            : undefined,
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={styles.screen}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
      >
        {!leaving && <QueryStatus query={query} loading="Loading members…" />}
        {query.data && (
          <>
            {admin && admin.requests.length > 0 && (
              <Section title="Requests to join">
                <RowGroup>
                  {admin.requests.map((request) => (
                    <JoinRequestRow
                      key={request.userId}
                      bookClubId={id}
                      request={request}
                      onFailed={() => void query.refetch()}
                    />
                  ))}
                </RowGroup>
              </Section>
            )}
            <Section title={count(members.length, "member")}>
              <MemberRows
                bookClubId={id}
                members={members}
                canManage={!!admin}
              />
            </Section>
            {admin && (
              <Section title="Who can join">
                <JoinPolicySetting
                  bookClubId={id}
                  joinPolicy={admin.joinPolicy}
                  pendingRequests={admin.requests.length}
                />
              </Section>
            )}
            {admin && (
              <Section
                title="Club notifications"
                description="Sent to members who use the iPhone app. Each person can also turn theirs off in Settings."
              >
                <ClubNotificationsSetting
                  bookClubId={id}
                  enabled={admin.notifications}
                />
              </Section>
            )}
            {leave.isError && <Alert message={leave.error.message} />}
            <RowGroup>
              <ActionRow
                label="Report this club"
                onPress={() =>
                  void report({ kind: "club", bookClubId: id }, "this club")
                }
              />
              <ActionRow
                label="Leave club"
                destructive
                disabled={leaving}
                onPress={() => void handleLeave()}
              />
            </RowGroup>
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[8], padding: space[6], paddingBottom: space[12] },
});
