import { useRef, useState, type PointerEvent } from "react";
import { swipeVote } from "@readers-choice/core/theme-deck";
import type { ThemeVote } from "@readers-choice/core/themes";

/** Sideways movement before a press becomes a drag. */
const DRAG_START = 8;
/** Speed is measured over the last moments of the drag, not all of it. */
const VELOCITY_WINDOW_MS = 80;

/**
 * Drag a card sideways to answer it, by touch or mouse. Give the card
 * `touch-pan-y` so the browser keeps vertical scrolling; when it takes over,
 * the drag is cancelled. `dx` is how far the card has been dragged.
 */
export function useSwipe(
  /** Which card is on top. A drag ends with its card, e.g. if a key answers it. */
  card: string | null,
  onSwipe: (vote: ThemeVote, dx: number) => void
) {
  const [drag, setDrag] = useState({ card, dx: 0 });
  const start = useRef<{
    id: number;
    x: number;
    card: string | null;
    dragging: boolean;
  } | null>(null);
  const samples = useRef<{ x: number; at: number }[]>([]);

  function reset() {
    start.current = null;
    samples.current = [];
    setDrag({ card, dx: 0 });
  }

  return {
    dx: drag.card === card ? drag.dx : 0,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (!event.isPrimary || event.button !== 0) return;
        start.current = {
          id: event.pointerId,
          x: event.clientX,
          card,
          dragging: false,
        };
        samples.current = [{ x: event.clientX, at: event.timeStamp }];
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const from = start.current;
        if (!from || from.id !== event.pointerId) return;
        // Released where the card couldn't see it, or the card has changed.
        if (event.buttons === 0 || from.card !== card) return reset();
        const moved = event.clientX - from.x;
        if (!from.dragging) {
          if (Math.abs(moved) < DRAG_START) return;
          from.dragging = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        samples.current = [
          ...samples.current.filter(
            (sample) => event.timeStamp - sample.at < VELOCITY_WINDOW_MS
          ),
          { x: event.clientX, at: event.timeStamp },
        ];
        setDrag({ card, dx: moved });
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        const from = start.current;
        if (!from || from.id !== event.pointerId) return;
        const moved = event.clientX - from.x;
        const recent = samples.current.find(
          (sample) => event.timeStamp - sample.at < VELOCITY_WINDOW_MS
        );
        const elapsed = recent ? event.timeStamp - recent.at : 0;
        const velocity =
          recent && elapsed > 0
            ? ((event.clientX - recent.x) / elapsed) * 1000
            : 0;
        const vote =
          from.dragging && from.card === card
            ? swipeVote(moved, velocity)
            : null;
        reset();
        if (vote) onSwipe(vote, moved);
      },
      onPointerCancel: reset,
      onLostPointerCapture: reset,
    },
  };
}
