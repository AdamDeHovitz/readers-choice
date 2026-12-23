import { useLocalSearchParams } from "expo-router";
import { FormScreen } from "@/components/form-screen";
import { SubscribeCalendar } from "@/features/calendar/subscribe-calendar";

/** Subscribe to the club's meetings, over its schedule. */
export default function ClubCalendar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <FormScreen>
      <SubscribeCalendar bookClubId={id} />
    </FormScreen>
  );
}
