import { FlatList, StyleSheet, View } from "react-native";
import { browseClubs } from "@readers-choice/contract/clubs";
import { useOperationQuery } from "@/api/queries";
import { EmptyState } from "@/components/empty-state";
import { QueryStatus, useRefreshControl } from "@/components/query-status";
import { Text } from "@/components/text";
import { BrowseRow } from "@/features/clubs/browse-row";
import { space } from "@/theme";

/** Clubs to join (clubs.browse), like the website's Browse page. */
export default function Browse() {
  const query = useOperationQuery(browseClubs, {});
  const refreshControl = useRefreshControl(query);

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={query.data?.clubs ?? []}
      keyExtractor={(club) => club.id}
      renderItem={({ item }) => <BrowseRow club={item} />}
      contentContainerStyle={styles.content}
      refreshControl={refreshControl}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text muted>
            Find a club to join. Invite-only clubs aren&apos;t listed.
          </Text>
          <QueryStatus query={query} loading="Loading clubs…" />
        </View>
      }
      ListEmptyComponent={
        query.data && (
          <EmptyState
            title="No clubs to browse yet"
            description="When a club opens up to new members, it shows up here."
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: space[3], padding: space[6] },
  header: { gap: space[3], marginBottom: space[1] },
});
