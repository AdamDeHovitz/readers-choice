import { useLocalSearchParams, useRouter } from "expo-router";
import { listClubMeetings } from "@readers-choice/contract/meetings";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { ScheduleMeetingForm } from "@/features/meetings/schedule-meeting-form";

/** Schedule a club's next meeting. Admins get here from the club's schedule. */
export default function ScheduleMeeting() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useOperationQuery(listClubMeetings, { bookClubId: id });

  return (
    <FormScreen>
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
    </FormScreen>
  );
}
