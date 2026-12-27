import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { getInvite } from "@readers-choice/contract/invites";
import { useOperationQuery } from "@/api/queries";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { VerifyEmailNotice } from "@/features/account/verify-email-notice";
import { AcceptInvite } from "@/features/invites/accept-invite";
import { pendingInvite } from "@/features/invites/pending-invite";
import { usePendingInvite } from "@/features/invites/use-pending-invite";

/** The club an invite link admits to (invites.get), and a button to join it. */
export default function JoinByInvite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const query = useOperationQuery(getInvite, { code });
  // The same link can be opened again while this is up.
  const pending = usePendingInvite();
  useEffect(() => {
    if (pending === code) pendingInvite.clear();
  }, [pending, code]);

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Opening the invite…" />
      <VerifyEmailNotice />
      {query.data && (
        <AcceptInvite
          key={code}
          code={code}
          invite={query.data}
          onFailed={() => void query.refetch()}
          // Back to the club if it's already open underneath, else in place
          // of this sheet.
          onOpen={() =>
            router.dismissTo({
              pathname: "/clubs/[id]",
              params: { id: query.data.bookClubId },
            })
          }
        />
      )}
    </FormScreen>
  );
}
