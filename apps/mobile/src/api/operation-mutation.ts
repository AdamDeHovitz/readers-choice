import type {
  MutationObserverOptions,
  QueryClient,
  QueryKey,
} from "@tanstack/react-query";
import type {
  InputOf,
  OperationContract,
  OutputOf,
} from "@readers-choice/contract/operation";
import type { OperationError } from "./operation-error";

/** Calls an operation; throws OperationError if it fails. */
export type RunOperation = <C extends OperationContract>(
  contract: C,
  input: InputOf<C>
) => Promise<{ data: OutputOf<C>; invalidate: readonly QueryKey[] }>;

/** A change to one cached query, shown before the server confirms a write. */
export interface OptimisticUpdate<Data, Input> {
  queryKey: QueryKey;
  update: (data: Data, input: Input) => Data;
  /** Reverses `update` alone, leaving other writes still under way in place. */
  undo: (data: Data, input: Input) => Data;
  /**
   * Send these writes one at a time. For writes that replace everything (a
   * whole ranking), so an earlier one can't land last and win.
   */
  serial?: boolean;
}

/**
 * How a mutation operation touches the query cache. On success, every query
 * whose key starts with one the server reported stale is refetched.
 *
 * Optimistic writes to one query can overlap (upvoting two themes quickly).
 * Only the last to finish refetches: an earlier refetch could read the server
 * before the later write lands, and flip it back on screen.
 */
export function operationMutationOptions<C extends OperationContract, Data>(
  queryClient: QueryClient,
  run: RunOperation,
  contract: C,
  optimistic?: OptimisticUpdate<Data, InputOf<C>>
): MutationObserverOptions<OutputOf<C>, OperationError, InputOf<C>> {
  const mutationKey = optimistic && [contract.name, ...optimistic.queryKey];
  const isLast = () =>
    !mutationKey || queryClient.isMutating({ mutationKey }) === 1;
  const change = (apply: (data: Data) => Data) => {
    if (!optimistic) return;
    queryClient.setQueryData<Data>(
      optimistic.queryKey,
      (data) => data && apply(data)
    );
  };

  return {
    mutationKey,
    scope:
      optimistic?.serial && mutationKey
        ? { id: JSON.stringify(mutationKey) }
        : undefined,
    mutationFn: async (input) => {
      const { data, invalidate } = await run(contract, input);
      if (isLast()) {
        await Promise.all(
          invalidate.map((key) =>
            queryClient.invalidateQueries({ queryKey: [...key] })
          )
        );
      }
      return data;
    },
    onMutate: async (input) => {
      if (!optimistic) return;
      // A refetch already under way would overwrite the change.
      await queryClient.cancelQueries({ queryKey: optimistic.queryKey });
      change((data) => optimistic.update(data, input));
    },
    onError: (_error, input) => {
      if (!optimistic) return;
      change((data) => optimistic.undo(data, input));
      if (isLast()) {
        void queryClient.invalidateQueries({ queryKey: optimistic.queryKey });
      }
    },
  };
}
