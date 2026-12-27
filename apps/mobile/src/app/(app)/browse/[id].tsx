import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { browseClubs } from "@readers-choice/contract/clubs";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { QueryStatus } from "@/components/query-status";
import { VerifyEmailNotice } from "@/features/account/verify-email-notice";
import { JoinClub } from "@/features/clubs/join-club";
import { space } from "@/theme";

/** A club you're not in: what it is, and how to join. */
export default function ClubPreview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useOperationQuery(browseClubs, {});
  const club = query.data?.clubs.find((c) => c.id === id);

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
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
            router.navigate({ pathname: "/clubs/[id]", params: { id } });
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space[6], paddingTop: space[8], gap: space[4] },
});
