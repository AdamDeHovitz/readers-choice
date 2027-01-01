import {
  hashKey,
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { useFocusEffect, useIsFocused } from "expo-router";
import { useCallback } from "react";
import type {
  InputOf,
  OperationContract,
  OutputOf,
} from "@readers-choice/contract/operation";
import { sessions } from "@/auth";
import { OperationError } from "./operation-error";
import {
  operationMutationOptions,
  type OptimisticUpdate,
} from "./operation-mutation";

/**
 * The cache key for a query: its contract's `cacheKey`, the same key the
 * server returns from writes that make it stale. Input the contract refuses
 * (a link with a part missing) gets a key of its own: the query then fails
 * with a message, instead of the screen crashing.
 */
export function queryKeyFor<C extends OperationContract>(
  contract: C,
  input: InputOf<C>
): QueryKey {
  const parsed = contract.input.safeParse(input);
  return contract.cacheKey && parsed.success
    ? contract.cacheKey(parsed.data)
    : [contract.name, input];
}

async function run<C extends OperationContract>(
  contract: C,
  input: InputOf<C>
) {
  // The server checks too, but JSON can't carry every mistake there: NaN
  // arrives as null, which often means "clear this".
  const parsed = contract.input.safeParse(input);
  if (!parsed.success) {
    throw new OperationError(
      "invalid_input",
      parsed.error.issues[0]?.message ?? "Invalid input"
    );
  }
  const response = await sessions.call(contract, input);
  if (!response.success) {
    throw new OperationError(response.code, response.error);
  }
  return response;
}

/** How often a `live` query looks for other members' changes. */
const LIVE_MS = 30_000;

/**
 * Read through a query operation, cached under its contract's key. Refetches
 * stale data when its screen comes back into view: tabs and the screens under
 * a pushed one stay mounted, so nothing else would.
 */
export function useOperationQuery<C extends OperationContract>(
  contract: C,
  input: InputOf<C>,
  options: {
    /** False waits, e.g. for something to search for. */
    enabled?: boolean;
    /** Show the last input's answer while a new one loads. */
    keepPrevious?: boolean;
    /** Ask again every 30 seconds while the screen is in view. */
    live?: boolean;
  } = {}
) {
  const queryClient = useQueryClient();
  const queryKey = queryKeyFor(contract, input);
  const queryHash = hashKey(queryKey);
  const isFocused = useIsFocused();
  useFocusEffect(
    useCallback(() => {
      void queryClient.refetchQueries(
        { predicate: (query) => query.queryHash === queryHash, stale: true },
        { cancelRefetch: false }
      );
    }, [queryClient, queryHash])
  );
  return useQuery<OutputOf<C>, OperationError>({
    queryKey,
    queryFn: async () => (await run(contract, input)).data,
    enabled: options.enabled,
    // Pauses by itself while the app is in the background.
    refetchInterval: options.live && isFocused ? LIVE_MS : false,
    placeholderData: options.keepPrevious ? keepPreviousData : undefined,
  });
}

/**
 * Call a mutation operation; the screens it makes stale refetch on success.
 * With `optimistic`, one cached query changes at once, and changes back if
 * the write fails (see ./operation-mutation).
 */
export function useOperationMutation<
  C extends OperationContract,
  Q extends OperationContract = OperationContract,
>(
  contract: C,
  optimistic?: Omit<OptimisticUpdate<OutputOf<Q>, InputOf<C>>, "queryKey"> & {
    query: Q;
    queryInput: InputOf<Q>;
  }
) {
  const queryClient = useQueryClient();
  return useMutation(
    operationMutationOptions<C, OutputOf<Q>>(
      queryClient,
      run,
      contract,
      optimistic && {
        queryKey: queryKeyFor(optimistic.query, optimistic.queryInput),
        update: optimistic.update,
        serial: optimistic.serial,
      }
    )
  );
}
