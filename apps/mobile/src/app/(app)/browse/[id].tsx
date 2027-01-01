import { useLocalSearchParams, useRouter } from "expo-router";
import { browseClubs } from "@readers-choice/contract/clubs";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { VerifyEmailNotice } from "@/features/account/verify-email-notice";
import { JoinClub } from "@/features/clubs/join-club";
import { useOpenClub } from "@/features/clubs/use-open-club";

/** A club you're not in: what it is, and how to join. */
export default function ClubPreview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const openClub = useOpenClub();
  const query = useOperationQuery(browseClubs, {});
  const club = query.data?.clubs.find((c) => c.id === id);

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the club…" />
      {query.data && !club && (
        <Alert message="This club isn't listed any more." />
      )}
      <VerifyEmailNotice />
      {club && (
        <JoinClub
          club={club}
          onOpen={() => {
            router.back();
            openClub(id);
          }}
        />
      )}
    </FormScreen>
  );
}
