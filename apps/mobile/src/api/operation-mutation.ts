import {
  hashKey,
  type MutationObserverOptions,
  type QueryClient,
  type QueryKey,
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
  /**
   * Send this query's serial writes one at a time, whatever their operation.
   * For writes where order matters: replacing a whole ranking, or switching
   * voting method and then voting.
   */
  serial?: boolean;
}

type Change = (data: unknown) => unknown;

/** The writes under way on one query. Gone once they've all finished. */
interface Overlay {
  /** What the server last confirmed. */
  confirmed: unknown;
  /** Changes on top of it, oldest first. */
  pending: Change[];
  /** What finished writes made stale, to refetch after the last one. */
  stale: Map<string, QueryKey>;
}

const overlays = new WeakMap<QueryClient, Map<string, Overlay>>();

function overlaysOf(queryClient: QueryClient): Map<string, Overlay> {
  const existing = overlays.get(queryClient);
  if (existing) return existing;
  const created = new Map<string, Overlay>();
  overlays.set(queryClient, created);
  return created;
}

/**
 * How a mutation operation touches the query cache. On success, every query
 * whose key starts with one the server reported stale is refetched.
 *
 * Optimistic writes to one query can overlap (voting for two books quickly),
 * even from different operations. The screen shows the confirmed data with
 * every pending change replayed on top, so one that fails disappears and
 * leaves the rest, online or off. Only the last to finish refetches: an
 * earlier refetch could read the server before a later write lands, and flip
 * it back on screen.
 */
export function operationMutationOptions<C extends OperationContract, Data>(
  queryClient: QueryClient,
  run: RunOperation,
  contract: C,
  optimistic?: OptimisticUpdate<Data, InputOf<C>>
): MutationObserverOptions<OutputOf<C>, OperationError, InputOf<C>, Change> {
  const refetch = (keys: Iterable<QueryKey>) =>
    Promise.all(
      [...keys].map((key) =>
        queryClient.invalidateQueries({ queryKey: [...key] })
      )
    );

  // For useMutationState: a write outlives the component that started it.
  const mutationKey = [contract.name];

  if (!optimistic) {
    return {
      mutationKey,
      mutationFn: async (input) => {
        const { data, invalidate } = await run(contract, input);
        await refetch(invalidate);
        return data;
      },
    };
  }

  const { queryKey, update, serial } = optimistic;
  const hash = hashKey(queryKey);
  const open = overlaysOf(queryClient);
  const show = ({ confirmed, pending }: Overlay) =>
    queryClient.setQueryData(
      queryKey,
      pending.reduce((data, change) => change(data), confirmed)
    );

  const markStale = (keys: readonly QueryKey[]) => {
    for (const key of keys) open.get(hash)?.stale.set(hashKey(key), key);
  };

  /** Settle one write, and refetch if it was the last under way. */
  async function finish(change: Change, succeeded: boolean) {
    const overlay = open.get(hash);
    if (!overlay) return;
    overlay.pending = overlay.pending.filter((other) => other !== change);
    if (succeeded) overlay.confirmed = change(overlay.confirmed);
    show(overlay);
    if (overlay.pending.length > 0) return;
    open.delete(hash);
    await refetch(overlay.stale.values());
  }

  return {
    mutationKey,
    scope: serial ? { id: hash } : undefined,
    mutationFn: async (input) => {
      const { data, invalidate } = await run(contract, input);
      markStale(invalidate);
      return data;
    },
    onMutate: async (input) => {
      const change: Change = (data) => data && update(data as Data, input);
      // A refetch already under way would overwrite the change.
      await queryClient.cancelQueries({ queryKey });
      const overlay = open.get(hash) ?? {
        confirmed: queryClient.getQueryData(queryKey),
        pending: [],
        stale: new Map<string, QueryKey>(),
      };
      open.set(hash, overlay);
      overlay.pending.push(change);
      show(overlay);
      return change;
    },
    onSuccess: (_data, _input, change) => finish(change, true),
    onError: (_error, _input, change) => {
      markStale([queryKey]);
      // Not awaited: the error shows now, even if a refetch hangs offline.
      if (change) void finish(change, false);
    },
  };
}
