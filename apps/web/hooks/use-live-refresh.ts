"use client";

import { useEffect, useEffectEvent } from "react";
import { useRouter } from "next/navigation";
import { createOperationClient } from "@readers-choice/contract/client";
import type {
  InputOf,
  OperationContract,
  OutputOf,
} from "@readers-choice/contract/operation";

/** How often an open page looks for other members' changes. */
const EVERY_MS = 30_000;
/** Coming back sooner than this after a look doesn't look again. */
const RECENT_MS = 5_000;

/** This site's own API: server actions run one at a time, and would hold up an answer. */
const api = createOperationClient({ baseUrl: "" });

/**
 * Keep a page current while someone is looking at it. Every 30 seconds, and
 * when they come back to the tab, ask the query behind the page for its data
 * and re-render the page if that's no longer what's `shown`. Re-rendering
 * each time would also prefetch every link on the page again.
 *
 * Client state, such as a half-swiped card, is kept. It waits while a dialog
 * is open, because the row it belongs to could go, and what they typed with it.
 */
export function useLiveRefresh<C extends OperationContract>(
  query: C,
  input: InputOf<C>,
  shown: OutputOf<C>
): void {
  const router = useRouter();

  const look = useEffectEvent(async () => {
    const before = JSON.stringify(shown);
    const answer = await api.call(query, input);
    // A failed look waits for the next one: the page still works.
    if (!answer.success || isBusy()) return;
    if (JSON.stringify(answer.data) !== before) router.refresh();
  });

  useEffect(() => {
    let last = Date.now();
    function lookIfOlderThan(age: number) {
      if (isBusy() || Date.now() - last < age) return;
      last = Date.now();
      void look();
    }
    const onReturn = () => lookIfOlderThan(RECENT_MS);
    // Checks often, so a page held back by a dialog catches up soon after.
    const timer = setInterval(() => lookIfOlderThan(EVERY_MS), RECENT_MS);
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);
}

/** Whether nobody's looking, or a dialog is open. */
function isBusy(): boolean {
  return (
    document.visibilityState === "hidden" ||
    document.querySelector('[role="dialog"]') !== null
  );
}
