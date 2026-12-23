import { useLocalSearchParams, useRouter } from "expo-router";
import { FormScreen } from "@/components/form-screen";
import { InviteLink } from "@/features/invites/invite-link";

/** Share the club's invite link (admins). */
export default function InvitePeople() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <FormScreen>
      <InviteLink bookClubId={id} onTurnedOff={() => router.back()} />
    </FormScreen>
  );
}
