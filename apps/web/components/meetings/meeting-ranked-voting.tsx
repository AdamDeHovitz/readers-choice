"use client";

import { useId } from "react";
import { DndContext, closestCenter, DragOverlay } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { saveRanking } from "@/app/actions/meetings";
import { useAction } from "@/hooks/use-action";
import { useRankedBallot } from "@/hooks/use-ranked-ballot";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import { Alert } from "@/components/ui/alert";
import { SaveStatus, useLastSaved } from "@/components/ui/save-status";
import {
  BookDragOverlay,
  DroppableRankedZone,
  SortableRankedBookItem,
  SortableUnrankedBookItem,
} from "./ranked-voting-items";
import type { Nomination } from "@readers-choice/contract/meetings";
import { count } from "@readers-choice/core/plural";

interface MeetingRankedVotingProps {
  meetingId: string;
  bookOptions: Nomination[];
  /** Nomination ids, best first. */
  initialRanking: string[];
  currentUserIsAdmin: boolean;
}

export function MeetingRankedVoting({
  meetingId,
  bookOptions,
  initialRanking,
  currentUserIsAdmin,
}: MeetingRankedVotingProps) {
  const dndId = useId();
  const sensors = useSortableSensors();
  const { lastSaved, markSaved } = useLastSaved();
  // Local state already reflects the ballot, so no page refresh is needed.
  const save = useAction(saveRanking, { refresh: false, onSuccess: markSaved });
  const { rankedIds, draggedId, add, remove, dragHandlers } = useRankedBallot(
    initialRanking,
    (ranking) => void save.run({ meetingId, ranking })
  );

  const rankedBooks = rankedIds.flatMap(
    (id) => bookOptions.find((option) => option.id === id) ?? []
  );
  const unrankedBooks = bookOptions.filter((bo) => !rankedIds.includes(bo.id));
  const draggedBook = bookOptions.find((option) => option.id === draggedId);

  return (
    <DndContext
      // dnd-kit's own ids differ between the server and the browser.
      id={dndId}
      sensors={sensors}
      collisionDetection={closestCenter}
      {...dragHandlers}
    >
      <div className="space-y-4">
        {/* Ranked books section */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h4 className="font-inria text-dark-900 text-sm font-semibold">
              Your Ranking
              {rankedBooks.length > 0 && (
                <span className="text-subtle-foreground ml-2 text-xs font-normal">
                  ({count(rankedBooks.length, "book")})
                </span>
              )}
            </h4>
            <SaveStatus saving={save.pending} lastSaved={lastSaved} />
          </div>

          {save.error && (
            <Alert variant="destructive" className="mb-3 p-2 text-xs">
              {save.error}
            </Alert>
          )}

          <SortableContext
            items={rankedIds}
            strategy={verticalListSortingStrategy}
          >
            <DroppableRankedZone isEmpty={rankedBooks.length === 0}>
              {rankedBooks.length === 0 ? (
                <>
                  <p className="text-dark-600 text-sm">
                    Drag books here to rank them, or click &quot;Add to
                    Ranking&quot; below.
                  </p>
                  <p className="text-subtle-foreground mt-1 text-xs">
                    Your #1 choice gets the most weight in determining the
                    winner.
                  </p>
                </>
              ) : (
                <div className="space-y-2">
                  {rankedBooks.map((bookOption, index) => (
                    <SortableRankedBookItem
                      key={bookOption.id}
                      bookOption={bookOption}
                      rank={index + 1}
                      onRemove={remove}
                      currentUserIsAdmin={currentUserIsAdmin}
                    />
                  ))}
                </div>
              )}
            </DroppableRankedZone>
          </SortableContext>
        </div>

        {/* Unranked books section */}
        {unrankedBooks.length > 0 && (
          <div>
            <h4 className="font-inria text-dark-900 mb-3 text-sm font-semibold">
              Not Ranked
              <span className="text-subtle-foreground ml-2 text-xs font-normal">
                ({count(unrankedBooks.length, "book")})
              </span>
            </h4>
            <p className="text-subtle-foreground mb-2 text-xs">
              These books will receive 0 points from your ballot.
            </p>
            <SortableContext
              items={unrankedBooks.map((option) => option.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {unrankedBooks.map((bookOption) => (
                  <SortableUnrankedBookItem
                    key={bookOption.id}
                    bookOption={bookOption}
                    onAdd={add}
                    currentUserIsAdmin={currentUserIsAdmin}
                  />
                ))}
              </div>
            </SortableContext>
          </div>
        )}
      </div>

      {/* Drag overlay for better visual feedback */}
      <DragOverlay>
        {draggedBook && <BookDragOverlay bookOption={draggedBook} />}
      </DragOverlay>
    </DndContext>
  );
}
