import { useEffect, useEffectEvent, type RefObject } from "react";
import type { DeckAction } from "@readers-choice/core/theme-deck";

/** Where the arrow keys or undo already mean something else. */
const OWN_KEYS =
  "input, textarea, select, [contenteditable], [role=dialog], [role=menu], [role=listbox], [role=radiogroup], [role=tablist]";

const ACTIONS: Partial<Record<string, DeckAction>> = {
  ArrowRight: "interested",
  ArrowLeft: "not_interested",
  ArrowDown: "skip",
};

function keyAction(event: KeyboardEvent): DeckAction | null {
  const modified =
    event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  return modified ? null : (ACTIONS[event.key] ?? null);
}

function isUndo(event: KeyboardEvent): boolean {
  const command = event.ctrlKey || event.metaKey;
  return (
    event.key.toLowerCase() === "z" &&
    command &&
    !event.shiftKey &&
    !event.altKey
  );
}

/** Whether the element's middle is in the window. */
function isOnScreen(element: HTMLElement): boolean {
  const { top, bottom } = element.getBoundingClientRect();
  const middle = (top + bottom) / 2;
  return middle >= 0 && middle <= window.innerHeight;
}

/**
 * Arrow keys for the theme deck: → interested, ← not for me, ↓ skip, and
 * Ctrl/Cmd+Z to undo. They work from anywhere on the page while the card is on
 * screen, except ↓, which scrolls the page unless focus is in the deck.
 */
export function useDeckKeys(
  deck: RefObject<HTMLElement | null>,
  {
    onAction,
    onUndo,
  }: { onAction: (action: DeckAction) => void; onUndo: () => void }
) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const root = deck.current;
    if (!root || event.defaultPrevented || event.repeat) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(OWN_KEYS) || !isOnScreen(root)) return;

    if (isUndo(event)) {
      event.preventDefault();
      onUndo();
      return;
    }

    const focused = root.contains(document.activeElement);
    const action = keyAction(event);
    if (!action || (action === "skip" && !focused)) return;
    event.preventDefault();
    // From here on ↓ skips too, and its hint shows.
    if (!focused) root.focus({ preventScroll: true });
    onAction(action);
  });

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
