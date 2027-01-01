"use client";

import { restoreAccount } from "@/app/actions/moderation";
import { useAction } from "@/hooks/use-action";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Accounts a super admin shut out, each with a way back in. */
export function SuspendedAccounts({
  accounts,
}: {
  accounts: { id: string; name: string; email: string }[];
}) {
  const restore = useAction(restoreAccount);
  return (
    <div className="space-y-3">
      {restore.error && <Alert variant="destructive">{restore.error}</Alert>}
      <ul className="bg-card border-border divide-border divide-y rounded-2xl border shadow-xs">
        {accounts.map((account) => (
          <li key={account.id} className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{account.name}</p>
              <p className="text-subtle-foreground truncate text-xs">
                {account.email}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Restore ${account.name}`}
              disabled={restore.pending}
              onClick={() => void restore.run({ userId: account.id })}
            >
              Restore
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
