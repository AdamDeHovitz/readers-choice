import { useEffect, useEffectEvent, type RefObject } from "react";
import type { DeckAction } from "@readers-choice/core/theme-deck";

/** Where the arrow keys or undo already mean something else. */
const OWN_KEYS =
  "input, textarea, select, [contenteditable], [role=dialog], [role=menu], [role=listbox], [role=radiogroup], [role=tablist]";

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
    if (target?.closest(OWN_KEYS)) return;
    const { top, bottom } = root.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    if (middle < 0 || middle > window.innerHeight) return;

    if (event.key.toLowerCase() === "z") {
      const command = event.ctrlKey || event.metaKey;
      if (!command || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onUndo();
      return;
    }

    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    const focused = root.contains(document.activeElement);
    const action: DeckAction | null =
      event.key === "ArrowRight"
        ? "interested"
        : event.key === "ArrowLeft"
          ? "not_interested"
          : event.key === "ArrowDown" && focused
            ? "skip"
            : null;
    if (!action) return;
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
