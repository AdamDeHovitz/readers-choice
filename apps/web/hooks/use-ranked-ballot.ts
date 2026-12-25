import { useState } from "react";
import type {
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";

/** The ranked list's drop area, for a drag that isn't over any book in it. */
export const RANKED_ZONE_ID = "ranked-zone";

/** The ranking as `book` passes over `target`: it joins or leaves the list. */
export function dragOver(
  ranking: string[],
  book: string,
  target: string
): string[] {
  const targetAt = ranking.indexOf(target);
  const overRanked = targetAt !== -1 || target === RANKED_ZONE_ID;
  if (ranking.includes(book)) {
    return overRanked ? ranking : ranking.filter((id) => id !== book);
  }
  if (!overRanked) return ranking;
  const at = targetAt === -1 ? ranking.length : targetAt;
  return [...ranking.slice(0, at), book, ...ranking.slice(at)];
}

/** The ranking once `book` is dropped on `target`. */
export function drop(
  ranking: string[],
  book: string,
  target: string
): string[] {
  const from = ranking.indexOf(book);
  const to = ranking.indexOf(target);
  return from === -1 || to === -1 ? ranking : arrayMove(ranking, from, to);
}

/**
 * A ranked ballot being dragged into order: which books are ranked, best
 * first, and which one is in hand. `onChange` gets each finished change.
 */
export function useRankedBallot(
  initialRanking: string[],
  onChange: (ranking: string[]) => void
) {
  const [rankedIds, setRankedIds] = useState(initialRanking);
  const [drag, setDrag] = useState<{ book: string; before: string[] } | null>(
    null
  );

  function change(ranking: string[]) {
    setRankedIds(ranking);
    onChange(ranking);
  }

  function onDragStart({ active }: DragStartEvent) {
    setDrag({ book: String(active.id), before: rankedIds });
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setRankedIds((ids) => dragOver(ids, String(active.id), String(over.id)));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setDrag(null);
    const ranking = over
      ? drop(rankedIds, String(active.id), String(over.id))
      : rankedIds;
    // Passing over the other list may already have moved it.
    if (ranking.join() !== drag?.before.join()) change(ranking);
  }

  function onDragCancel() {
    if (drag) setRankedIds(drag.before);
    setDrag(null);
  }

  return {
    rankedIds,
    draggedId: drag?.book ?? null,
    add: (id: string) => change([...rankedIds, id]),
    remove: (id: string) => change(rankedIds.filter((other) => other !== id)),
    dragHandlers: { onDragStart, onDragOver, onDragEnd, onDragCancel },
  };
}
