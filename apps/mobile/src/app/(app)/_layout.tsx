import { NativeTabs } from "expo-router/native-tabs";
import { useOpenPendingInvite } from "@/features/invites/use-pending-invite";
import { usePushNotifications } from "@/features/notifications/use-push";
import { colors } from "@/theme";

/** The app's top level: the website's app tabs, as iOS's own tab bar. */
export default function AppTabs() {
  useOpenPendingInvite();
  usePushNotifications();
  return (
    <NativeTabs tintColor={colors.primary}>
      <NativeTabs.Trigger name="(clubs)">
        <NativeTabs.Trigger.Icon
          sf={{ default: "books.vertical", selected: "books.vertical.fill" }}
        />
        <NativeTabs.Trigger.Label>My clubs</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="browse">
        <NativeTabs.Trigger.Icon
          sf={{ default: "safari", selected: "safari.fill" }}
        />
        <NativeTabs.Trigger.Label>Browse</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon
          sf={{ default: "gearshape", selected: "gearshape.fill" }}
        />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
