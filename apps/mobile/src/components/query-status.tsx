import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshControl } from "react-native";
import type { OperationError } from "@/api/operation-error";
import { colors } from "@/theme";
import { QueryError } from "./query-error";
import { Text } from "./text";

type Query = UseQueryResult<unknown, OperationError>;
type Refetchable = { refetch: () => Promise<unknown> };

/**
 * How a screen's query is doing: loading, or failed with a way to retry.
 * Nothing once it has data, except when a refresh fails: the content stays,
 * under the error.
 */
export function QueryStatus({
  query,
  loading,
}: {
  query: Query;
  /** e.g. "Loading themes…" */
  loading: string;
}) {
  if (query.isError && !query.isFetching) {
    return (
      <QueryError error={query.error} retry={() => void query.refetch()} />
    );
  }
  if (query.data !== undefined) return null;
  return (
    <Text muted accessibilityLiveRegion="polite">
      {loading}
    </Text>
  );
}

/**
 * Pull to refresh, for a list's or ScrollView's `refreshControl`. Spins only
 * for the reader's own pull: background refetches (after an answer, or on
 * returning to the app) shouldn't shove the content down.
 */
export function useRefreshControl(...queries: Refetchable[]) {
  const [refreshing, setRefreshing] = useState(false);
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void Promise.all(queries.map((query) => query.refetch())).finally(() =>
          setRefreshing(false)
        );
      }}
      tintColor={colors.primary}
    />
  );
}
