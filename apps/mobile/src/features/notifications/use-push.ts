import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { sessions } from "@/auth";
import * as push from "./push";
import type { PermissionState } from "./push.types";
import { pushTarget, type PushTarget } from "./push-target";
import { createPushRegistration } from "./registration";

const registration = createPushRegistration(
  sessions,
  {
    getPermission: push.getPermission,
    getPushToken: push.getPushToken,
    stopPushes: push.stopPushes,
  },
  () => Intl.DateTimeFormat().resolvedOptions().timeZone
);

/** Run now, and whenever the app comes back to the front. */
function useOnOpen(run: () => void) {
  useEffect(() => {
    run();
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") run();
    });
    return () => subscription.remove();
  }, [run]);
}

const syncIfAvailable = () => {
  if (push.pushAvailable) void registration.sync();
};

/**
 * Keep this phone registered, refresh what a notification is about, and open
 * it when tapped. For the signed-in part of the app, once.
 */
export function usePushNotifications() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const tapped = push.useTappedPush();
  useOnOpen(syncIfAvailable);

  const refresh = useCallback(
    ({ stale }: PushTarget) => {
      for (const queryKey of stale) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    [queryClient]
  );

  useEffect(
    () =>
      push.onPushReceived((data) => {
        const target = pushTarget(data);
        if (target) refresh(target);
      }),
    [refresh]
  );

  useEffect(() => {
    if (!tapped) return;
    push.clearTappedPush();
    const target = pushTarget(tapped.data);
    if (!target) return;
    refresh(target);
    router.navigate(target.screen, { withAnchor: true });
  }, [tapped, refresh, router]);
}

/**
 * Whether notifications are allowed; null until known, and where there are
 * none. `ask` shows iOS's question.
 */
export function usePushPermission(): {
  permission: PermissionState | null;
  ask: () => Promise<void>;
} {
  const [permission, setPermission] = useState<PermissionState | null>(null);
  // Someone may have changed it in iOS Settings meanwhile.
  const check = useCallback(() => {
    if (push.pushAvailable) void push.getPermission().then(setPermission);
  }, []);
  useOnOpen(check);
  return {
    permission,
    async ask() {
      setPermission(await push.requestPermission());
      syncIfAvailable();
    },
  };
}
