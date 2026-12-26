"use client";

import { BLOCK_EXPLAINED } from "@readers-choice/core/moderation";
import { blockPerson, unblockPerson } from "@/app/actions/moderation";
import { useAction } from "@/hooks/use-action";

/** Stop seeing, or see again, what someone writes. */
export function BlockButton({
  bookClubId,
  person,
  isBlocked,
}: {
  bookClubId: string;
  person: { id: string; name: string };
  isBlocked: boolean;
}) {
  const block = useAction(blockPerson);
  const unblock = useAction(unblockPerson);
  const error = block.error ?? unblock.error;

  function handleClick() {
    block.reset();
    unblock.reset();
    if (isBlocked) {
      void unblock.run({ userId: person.id });
    } else if (confirm(`Block ${person.name}?\n\n${BLOCK_EXPLAINED}`)) {
      void block.run({ bookClubId, userId: person.id });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={block.pending || unblock.pending}
        aria-label={`${isBlocked ? "Unblock" : "Block"} ${person.name}`}
        className="text-muted-foreground hover:bg-muted hover:text-foreground h-9 rounded-lg px-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isBlocked ? "Unblock" : "Block"}
      </button>
      {error && (
        <p role="alert" className="text-destructive w-full px-2 text-sm">
          {error}
        </p>
      )}
    </>
  );
}
