import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { ManageMember } from "@/features/members/manage-member";
import { useClubMembers } from "@/features/members/use-club-members";

/** What you can do about one member: report them, or as an admin, more. */
export default function ManageMemberSheet() {
  const { id, userId } = useLocalSearchParams<{ id: string; userId: string }>();
  const router = useRouter();
  const query = useClubMembers();
  const { members, admin } = query.data ?? {};
  const member = members?.find((m) => m.id === userId);

  // As it was when the sheet opened: stepping down refreshes the club before
  // the sheet closes, and its close callback goes if its content does.
  const [canManage, setCanManage] = useState<boolean | null>(null);
  if (query.data && canManage === null) setCanManage(!!admin);

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading…" />
      {canManage !== null && (
        <ManageMember
          canManage={canManage}
          bookClubId={id}
          member={member}
          inviteActive={admin?.inviteActive ?? false}
          onDone={() => router.back()}
        />
      )}
    </FormScreen>
  );
}
