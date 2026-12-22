import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshControl } from "react-native";
import type { OperationError } from "@/api/operation-error";
import { colors } from "@/theme";
import { QueryError } from "./query-error";
import { Text } from "./text";

type Query = UseQueryResult<unknown, OperationError>;

/** What a screen shows instead of its content until its query has data. */
export function QueryStatus({
  query,
  loading,
}: {
  query: Query;
  /** e.g. "Loading themes…" */
  loading: string;
}) {
  if (query.isError) {
    return (
      <QueryError error={query.error} retry={() => void query.refetch()} />
    );
  }
  return (
    <Text muted accessibilityLiveRegion="polite">
      {loading}
    </Text>
  );
}

/**
 * Pull to refresh, for a list's or ScrollView's `refreshControl`. Spins only
 * for the reader's own pull: background refetches (after an upvote, or on
 * returning to the app) shouldn't shove the content down.
 */
export function useRefreshControl(query: Query) {
  const [refreshing, setRefreshing] = useState(false);
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void query.refetch().finally(() => setRefreshing(false));
      }}
      tintColor={colors.primary}
    />
  );
}
