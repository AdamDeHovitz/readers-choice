import { useRouter } from "expo-router";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { EditMeetingForm } from "@/features/meetings/edit-meeting-form";
import { useMeeting } from "@/features/meetings/use-meeting";

/** Change a meeting. Admins get here from the meeting's menu. */
export default function EditMeeting() {
  const router = useRouter();
  const query = useMeeting();
  const meeting = query.data;
  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the meeting…" />
      {meeting && !meeting.canManage && (
        <Alert message="Only club admins can edit meetings." />
      )}
      {meeting?.canManage && (
        <EditMeetingForm meeting={meeting} onDone={() => router.back()} />
      )}
    </FormScreen>
  );
}
