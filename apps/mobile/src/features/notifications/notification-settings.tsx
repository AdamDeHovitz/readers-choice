import * as Linking from "expo-linking";
import {
  getNotificationPreferences,
  setNotificationPreference,
} from "@readers-choice/contract/notifications";
import { NOTIFICATION_CATEGORIES } from "@readers-choice/core/notifications";
import { useOperationMutation, useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { QueryStatus } from "@/components/query-status";
import { ActionRow, RowGroup, SwitchRow } from "@/components/row-group";
import { Section } from "@/components/section";
import { usePushPermission } from "./use-push";

/** Settings: allow notifications, then choose which. */
export function NotificationSettings() {
  const { permission, ask } = usePushPermission();
  if (!permission) return null;
  if (permission === "granted") {
    return (
      <Section title="Notifications">
        <CategorySwitches />
      </Section>
    );
  }
  const denied = permission === "denied";
  return (
    <Section
      title="Notifications"
      description={denied ? "Off in iPhone Settings" : undefined}
    >
      <RowGroup>
        {denied ? (
          <ActionRow
            label="Open iPhone Settings"
            external
            onPress={() => void Linking.openSettings()}
          />
        ) : (
          <ActionRow label="Turn on notifications" onPress={() => void ask()} />
        )}
      </RowGroup>
    </Section>
  );
}

function CategorySwitches() {
  const query = useOperationQuery(getNotificationPreferences, {});
  const save = useOperationMutation(setNotificationPreference, {
    query: getNotificationPreferences,
    queryInput: {},
    update: (data, { category, enabled }) => ({
      enabled: { ...data.enabled, [category]: enabled },
    }),
    serial: true, // the last tap wins
  });
  const { data } = query;
  return (
    <>
      <QueryStatus query={query} loading="Loading your choices…" />
      {data && (
        <RowGroup>
          {NOTIFICATION_CATEGORIES.map(({ category, label }) => (
            <SwitchRow
              key={category}
              label={label}
              value={data.enabled[category]}
              onChange={(enabled) => save.mutate({ category, enabled })}
            />
          ))}
        </RowGroup>
      )}
      {save.error && <Alert message={save.error.message} />}
    </>
  );
}
