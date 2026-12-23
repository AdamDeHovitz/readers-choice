import { usePathname, useRouter } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";
import { pendingInvite } from "./pending-invite";

/** The invite code waiting for the reader to sign in, if any. */
export function usePendingInvite(): string | null {
  return useSyncExternalStore(pendingInvite.subscribe, pendingInvite.get);
}

/** Once signed in, open the invite that brought the reader here. */
export function useOpenPendingInvite() {
  const router = useRouter();
  const code = usePendingInvite();
  const pathname = usePathname();
  // Already signed in, the link goes straight to the join screen.
  const waiting = code !== null && pathname !== `/join/${code}`;
  useEffect(() => {
    if (!waiting) return;
    router.navigate(
      { pathname: "/join/[code]", params: { code } },
      { withAnchor: true }
    );
  }, [waiting, code, router]);
}
