import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import type {
  InputOf,
  OperationContract,
  OutputOf,
} from "@readers-choice/contract/operation";
import { sessions } from "@/auth";
import { OperationError } from "./operation-error";

/**
 * The cache key for a query: its contract's `cacheKey`, the same key the
 * server returns from writes that make it stale.
 */
export function queryKeyFor<C extends OperationContract>(
  contract: C,
  input: InputOf<C>
): QueryKey {
  return contract.cacheKey
    ? contract.cacheKey(contract.input.parse(input))
    : [contract.name, input];
}

async function run<C extends OperationContract>(
  contract: C,
  input: InputOf<C>
) {
  const response = await sessions.call(contract, input);
  if (!response.success) {
    throw new OperationError(response.code, response.error);
  }
  return response;
}

/** Read through a query operation, cached under its contract's key. */
export function useOperationQuery<C extends OperationContract>(
  contract: C,
  input: InputOf<C>
) {
  return useQuery<OutputOf<C>, OperationError>({
    queryKey: queryKeyFor(contract, input),
    queryFn: async () => (await run(contract, input)).data,
  });
}

/** A change to one cached query, shown before the server confirms a write. */
export interface OptimisticUpdate<Q extends OperationContract, Input> {
  query: Q;
  queryInput: InputOf<Q>;
  update: (data: OutputOf<Q>, input: Input) => OutputOf<Q>;
}

/**
 * Call a mutation operation. On success, refetches every query whose key
 * starts with one the server reported stale. With `optimistic`, the cached
 * query changes at once, and goes back to the server's version on failure.
 */
export function useOperationMutation<
  C extends OperationContract,
  Q extends OperationContract = OperationContract,
>(contract: C, optimistic?: OptimisticUpdate<Q, InputOf<C>>) {
  const queryClient = useQueryClient();
  const optimisticKey =
    optimistic && queryKeyFor(optimistic.query, optimistic.queryInput);
  return useMutation<
    OutputOf<C>,
    OperationError,
    InputOf<C>,
    OutputOf<Q> | undefined
  >({
    onMutate: async (input) => {
      if (!optimistic || !optimisticKey) return undefined;
      // A refetch already under way would overwrite the change.
      await queryClient.cancelQueries({ queryKey: optimisticKey });
      const before = queryClient.getQueryData<OutputOf<Q>>(optimisticKey);
      if (before !== undefined) {
        queryClient.setQueryData(
          optimisticKey,
          optimistic.update(before, input)
        );
      }
      return before;
    },
    onError: (_error, _input, before) => {
      if (!optimisticKey || before === undefined) return;
      queryClient.setQueryData(optimisticKey, before);
      void queryClient.invalidateQueries({ queryKey: optimisticKey });
    },
    mutationFn: async (input) => {
      const response = await run(contract, input);
      await Promise.all(
        response.invalidate.map((key) =>
          queryClient.invalidateQueries({ queryKey: [...key] })
        )
      );
      return response.data;
    },
  });
}
