import { useLocalSearchParams, useRouter } from "expo-router";
import { listClubMeetings } from "@readers-choice/contract/meetings";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { LogPastMeetingForm } from "@/features/meetings/log-past-meeting-form";

/** Add a past meeting to a club's history. Admins get here from the schedule. */
export default function LogPastMeeting() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useOperationQuery(listClubMeetings, { bookClubId: id });
  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the club…" />
      {query.data && !query.data.canSchedule && (
        <Alert message="Only club admins can log meetings." />
      )}
      {query.data?.canSchedule && (
        <LogPastMeetingForm bookClubId={id} onDone={() => router.back()} />
      )}
    </FormScreen>
  );
}
