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
  // Any screen may show something they wrote.
  const onSuccess = () => void queryClient.invalidateQueries();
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
      block.mutate({ bookClubId, userId: person.id }, { onSuccess });
    },
    unblock(userId: string) {
      block.reset();
      unblock.mutate({ userId }, { onSuccess });
    },
  };
}
