import { useQueryClient } from "@tanstack/react-query";
import {
  blockPerson,
  unblockPerson,
} from "@readers-choice/contract/moderation";
import { BLOCK_EXPLAINED } from "@readers-choice/core/moderation";
import { useOperationMutation } from "@/api/queries";
import { confirm } from "@/lib/confirm";

/** Block someone, after asking, or unblock them. */
export function useBlock() {
  const queryClient = useQueryClient();
  // Any screen may show something they wrote. Not mutate's own onSuccess, which
  // is skipped if the sheet or row that asked has gone by then.
  const refreshAfter = (change: Promise<unknown>) =>
    void change.then(
      () => queryClient.invalidateQueries(),
      () => undefined // Shown through `error`.
    );
  const block = useOperationMutation(blockPerson);
  const unblock = useOperationMutation(unblockPerson);
  return {
    pending: block.isPending || unblock.isPending,
    error: block.error ?? unblock.error,
    async block(bookClubId: string, person: { id: string; name: string }) {
      const sure = await confirm({
        title: `Block ${person.name}?`,
        message: BLOCK_EXPLAINED,
        confirmLabel: "Block",
      });
      if (!sure) return;
      unblock.reset();
      refreshAfter(block.mutateAsync({ bookClubId, userId: person.id }));
    },
    unblock(userId: string) {
      block.reset();
      refreshAfter(unblock.mutateAsync({ userId }));
    },
  };
}
