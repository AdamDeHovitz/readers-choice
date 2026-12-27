import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import type { PermissionState } from "./push.types";

/** Expo Go can't get notifications meant for this app. */
export const pushAvailable = !isRunningInExpoGo();

// Show them while the app is open too.
if (pushAvailable) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

const toState = ({
  granted,
  canAskAgain,
}: Notifications.NotificationPermissionsStatus): PermissionState => {
  if (granted) return "granted";
  return canAskAgain ? "undetermined" : "denied";
};

export async function getPermission(): Promise<PermissionState> {
  return toState(await Notifications.getPermissionsAsync());
}

/** Shows iOS's own question the first time; after that, only the answer. */
export async function requestPermission(): Promise<PermissionState> {
  return toState(
    await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    })
  );
}

/** This phone's address at Expo. Asks Apple and Expo, so it can fail offline. */
export async function getPushToken(): Promise<string> {
  const { data } = await Notifications.getExpoPushTokenAsync({
    projectId: Constants.expoConfig?.extra?.eas?.projectId,
    // Local builds use scripts/fake-expo-push.mjs (set by ios-sim.sh).
    baseUrl: process.env.EXPO_PUBLIC_EXPO_PUSH_API || undefined,
  });
  return data;
}

/**
 * Stop getting notifications until `getPushToken` is next called. That also
 * turns on Expo's own registration, which is saved and would sign this phone
 * up again at the next launch, so turn it off here.
 */
export async function stopPushes(): Promise<void> {
  if (!pushAvailable) return;
  await Promise.all([
    Notifications.setAutoServerRegistrationEnabledAsync(false),
    Notifications.unregisterForNotificationsAsync(),
  ]);
}

/** Call back with the data of each notification that arrives while open. */
export function onPushReceived(listener: (data: unknown) => void): () => void {
  const subscription = Notifications.addNotificationReceivedListener(
    ({ request }) => listener(request.content.data)
  );
  return () => subscription.remove();
}

/** The notification the reader just tapped, even if that opened the app. */
export function useTappedPush(): { data?: unknown } | null {
  const response = Notifications.useLastNotificationResponse();
  return response ? response.notification.request.content : null;
}

export function clearTappedPush(): void {
  Notifications.clearLastNotificationResponse();
}
