import { useLocalSearchParams } from "expo-router";
import { getMeeting } from "@readers-choice/contract/meetings";
import { useOperationQuery } from "@/api/queries";

/** The meeting in the route's `[id]`: the meeting screen and all its sheets. */
export function useMeeting() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return useOperationQuery(getMeeting, { meetingId: id });
}
