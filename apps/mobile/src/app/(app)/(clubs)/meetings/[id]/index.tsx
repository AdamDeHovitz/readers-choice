import { useQueryClient } from "@tanstack/react-query";
import { Stack, useRouter } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { keys } from "@readers-choice/contract/keys";
import { deleteMeeting, type Meeting } from "@readers-choice/contract/meetings";
import { getMeetingPhase } from "@readers-choice/core/meeting-schedule";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import {
  MeetingHeader,
  meetingTitle,
} from "@/features/meetings/meeting-header";
import { MeetingStage } from "@/features/meetings/meeting-stage";
import { useMeeting } from "@/features/meetings/use-meeting";
import { confirm } from "@/lib/confirm";
import { colors, space } from "@/theme";

/** One meeting (meetings.get): nominate, vote, see the results, pick the book. */
export default function MeetingScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useMeeting();
  const refreshControl = useRefreshControl(query, {
    // The ballot shows each book's wait at the member's libraries.
    refetch: () =>
      queryClient.refetchQueries({
        queryKey: keys.myLibraries(),
        type: "active",
      }),
  });
  const remove = useOperationMutation(deleteMeeting);
  const meeting = query.data;
  // Once deleted, it can't be found, which isn't news on the way out.
  const deleting = remove.isPending || remove.isSuccess;

  async function handleDelete(target: Meeting) {
    const sure = await confirm({
      title: "Delete this meeting?",
      message: `"${meetingTitle(target)}", its nominations and its votes will be gone for good.`,
      confirmLabel: "Delete",
    });
    if (!sure) return;
    remove.mutate({ meetingId: target.id }, { onSuccess: () => router.back() });
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: meeting?.club.name ?? "",
          unstable_headerRightItems: meeting?.canManage
            ? () => [
                {
                  type: "menu",
                  label: "Manage meeting",
                  accessibilityLabel: "Manage meeting",
                  icon: { type: "sfSymbol", name: "ellipsis" },
                  menu: {
                    items: [
                      {
                        type: "action",
                        label: "Edit meeting",
                        icon: { type: "sfSymbol", name: "pencil" },
                        onPress: () =>
                          router.push({
                            pathname: "/meetings/[id]/edit",
                            params: { id: meeting.id },
                          }),
                      },
                      {
                        type: "action",
                        label: "Delete meeting",
                        icon: { type: "sfSymbol", name: "trash" },
                        destructive: true,
                        onPress: () => void handleDelete(meeting),
                      },
                    ],
                  },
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
        {!deleting && (
          <QueryStatus query={query} loading="Loading the meeting…" />
        )}
        {remove.isError && <Alert message={remove.error.message} />}
        {meeting && (
          <View
            style={[styles.meeting, deleting && styles.deleting]}
            pointerEvents={deleting ? "none" : "auto"}
          >
            <MeetingHeader meeting={meeting} />
            <MeetingStage
              // Each stage starts fresh, e.g. without the ballot's old error.
              key={getMeetingPhase(meeting)}
              meeting={meeting}
            />
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { gap: space[6], padding: space[6], paddingBottom: space[12] },
  meeting: { gap: space[8] },
  deleting: { opacity: 0.5 },
});
