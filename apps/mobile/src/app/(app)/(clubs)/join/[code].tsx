import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { getInvite } from "@readers-choice/contract/invites";
import { useOperationQuery } from "@/api/queries";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { AcceptInvite } from "@/features/invites/accept-invite";
import { pendingInvite } from "@/features/invites/pending-invite";

/** The club an invite link admits to (invites.get), and a button to join it. */
export default function JoinByInvite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const query = useOperationQuery(getInvite, { code });
  useEffect(() => pendingInvite.clear(), [code]);

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Opening the invite…" />
      {query.data && (
        <AcceptInvite
          code={code}
          invite={query.data}
          onOpen={() => {
            router.back();
            router.push({
              pathname: "/clubs/[id]",
              params: { id: query.data.bookClubId },
            });
          }}
        />
      )}
    </FormScreen>
  );
}
