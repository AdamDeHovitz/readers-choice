import { useLocalSearchParams } from "expo-router";
import { getClubMembers } from "@readers-choice/contract/clubs";
import { useOperationQuery } from "@/api/queries";

/** Who's in the club whose id is in the screen's URL (clubs.members). */
export function useClubMembers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return useOperationQuery(getClubMembers, { bookClubId: id });
}
