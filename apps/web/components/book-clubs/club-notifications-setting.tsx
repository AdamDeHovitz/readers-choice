"use client";

import {
  CLUB_NOTIFICATIONS,
  type ClubNotificationGroup,
} from "@readers-choice/core/notifications";
import { setClubNotifications } from "@/app/actions/book-clubs";
import { useAction } from "@/hooks/use-action";
import { Alert } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";

/** Admins choose what the club sends its members' phones; saved right away. */
export function ClubNotificationsSetting({
  bookClubId,
  enabled,
}: {
  bookClubId: string;
  enabled: Record<ClubNotificationGroup, boolean>;
}) {
  const { run, pending, error } = useAction(setClubNotifications);
  return (
    <div className="space-y-3">
      {error && <Alert variant="destructive">{error}</Alert>}
      <ul className="bg-card border-border divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
        {CLUB_NOTIFICATIONS.map(({ group, label, description }) => (
          <li key={group}>
            <label className="flex min-h-11 items-center gap-3 p-3 sm:p-4">
              <span className="min-w-0 flex-1">
                <span className="font-inria text-foreground block font-bold">
                  {label}
                </span>
                <span className="text-muted-foreground block text-sm">
                  {description}
                </span>
              </span>
              <Switch
                aria-label={label}
                checked={enabled[group]}
                disabled={pending}
                onCheckedChange={(checked) =>
                  void run({ bookClubId, group, enabled: checked })
                }
              />
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
