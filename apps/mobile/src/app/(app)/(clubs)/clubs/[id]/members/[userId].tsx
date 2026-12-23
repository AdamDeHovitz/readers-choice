import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { ManageMember } from "@/features/members/manage-member";
import { useClubMembers } from "@/features/members/use-club-members";

/** What an admin can change about one member. */
export default function ManageMemberSheet() {
  const { id, userId } = useLocalSearchParams<{ id: string; userId: string }>();
  const router = useRouter();
  const query = useClubMembers();
  const { members, admin } = query.data ?? {};
  const member = members?.find((m) => m.id === userId);

  // Stepping down refreshes the club before the sheet closes. Keep the sheet's
  // content mounted through that: its close callback goes when it does.
  const [opened, setOpened] = useState(false);
  if (admin && !opened) setOpened(true);

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading…" />
      {query.data && !admin && !opened && (
        <Alert message="Only admins can do this." />
      )}
      {opened && (
        <ManageMember
          bookClubId={id}
          member={member}
          inviteActive={admin?.inviteActive ?? false}
          onDone={() => router.back()}
        />
      )}
    </FormScreen>
  );
}
