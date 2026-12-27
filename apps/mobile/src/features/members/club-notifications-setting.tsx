import {
  getClubMembers,
  setClubNotifications,
} from "@readers-choice/contract/clubs";
import {
  CLUB_NOTIFICATIONS,
  type ClubNotificationGroup,
} from "@readers-choice/core/notifications";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { RowGroup, SwitchRow } from "@/components/row-group";

/** Admins choose what the club sends its members' phones; saved right away. */
export function ClubNotificationsSetting({
  bookClubId,
  enabled,
}: {
  bookClubId: string;
  enabled: Record<ClubNotificationGroup, boolean>;
}) {
  const save = useOperationMutation(setClubNotifications, {
    query: getClubMembers,
    queryInput: { bookClubId },
    update: (data, { group, enabled: on }) => ({
      ...data,
      admin: data.admin && {
        ...data.admin,
        notifications: { ...data.admin.notifications, [group]: on },
      },
    }),
    serial: true, // the last tap wins
  });
  return (
    <>
      {save.isError && <Alert message={save.error.message} />}
      <RowGroup>
        {CLUB_NOTIFICATIONS.map(({ group, label, description }) => (
          <SwitchRow
            key={group}
            label={label}
            description={description}
            value={enabled[group]}
            onChange={(on) => save.mutate({ bookClubId, group, enabled: on })}
          />
        ))}
      </RowGroup>
    </>
  );
}
