"use client";

import type { BlockedPerson } from "@readers-choice/contract/moderation";
import { unblockPerson } from "@/app/actions/moderation";
import { useAction } from "@/hooks/use-action";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function BlockedPeople({ people }: { people: BlockedPerson[] }) {
  const unblock = useAction(unblockPerson);
  return (
    <div className="space-y-3">
      {unblock.error && <Alert variant="destructive">{unblock.error}</Alert>}
      <ul className="divide-border divide-y">
        {people.map((person) => (
          <li
            key={person.id}
            className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
          >
            <p className="min-w-0 flex-1 truncate font-bold">{person.name}</p>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Unblock ${person.name}`}
              disabled={unblock.pending}
              onClick={() => void unblock.run({ userId: person.id })}
            >
              Unblock
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
