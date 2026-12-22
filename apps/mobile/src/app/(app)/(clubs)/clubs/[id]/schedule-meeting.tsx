import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { listClubMeetings } from "@readers-choice/contract/meetings";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { QueryStatus } from "@/components/query-status";
import { ScheduleMeetingForm } from "@/features/meetings/schedule-meeting-form";
import { colors, space } from "@/theme";

/** Schedule a club's next meeting. Admins get here from the club's schedule. */
export default function ScheduleMeeting() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useOperationQuery(listClubMeetings, { bookClubId: id });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <QueryStatus query={query} loading="Loading the club…" />
      {query.data && !query.data.canSchedule && (
        <Alert message="Only club admins can schedule meetings." />
      )}
      {query.data?.canSchedule && (
        <ScheduleMeetingForm
          bookClubId={id}
          meetings={query.data.meetings}
          onDone={() => router.back()}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.background },
  content: { padding: space[6], paddingBottom: space[12] },
});
