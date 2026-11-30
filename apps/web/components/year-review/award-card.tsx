import type {
  YearReviewAward,
  YearReviewEntry,
} from "@readers-choice/contract/year-review";
import { ChevronRightIcon } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AwardControls } from "./award-controls";

const REVEALS_LABEL = {
  nominations: "Reveals who nominated which books",
  ballots: "Reveals how members voted",
} as const;

const PLACE = ["1st", "2nd", "3rd"];

/** One award: its podium or winners, and how it's worked out. */
export function AwardCard({
  award,
  bookClubId,
  year,
  canEdit,
}: {
  award: YearReviewAward;
  bookClubId: string;
  year: number;
  canEdit: boolean;
}) {
  const { outcome } = award;
  const muted = award.hidden || outcome.status !== "ready";
  const isBook = award.kind === "book";
  // A passing mention: just the next place, all of it if tied.
  const secondPlace =
    outcome.status === "ready"
      ? outcome.runnersUp.filter((e) => e.place === outcome.runnersUp[0]?.place)
      : [];

  return (
    <Card className="gap-4 px-5">
      <div className="flex items-start justify-between gap-3">
        <h3
          className={cn(
            "font-display min-w-0 pt-1 text-2xl leading-tight text-balance",
            muted && "opacity-60"
          )}
        >
          {award.title}
        </h3>
        {canEdit && (
          <AwardControls award={award} bookClubId={bookClubId} year={year} />
        )}
      </div>

      <div className={cn("space-y-4", muted && "opacity-60")}>
        {canEdit && (award.hidden || award.reveals) && (
          <div className="flex flex-wrap gap-2">
            {award.hidden && (
              <Badge variant="outline">Hidden from members</Badge>
            )}
            {award.reveals && (
              <Badge variant="outline">{REVEALS_LABEL[award.reveals]}</Badge>
            )}
          </div>
        )}
        {award.note && (
          <p className="border-rust-300 border-l-2 pl-3 text-base italic">
            {award.note}
          </p>
        )}

        {outcome.status !== "ready" ? (
          <p className="text-muted-foreground text-sm">{outcome.reason}</p>
        ) : award.display === "podium" ? (
          <Podium
            entries={[...outcome.winners, ...outcome.runnersUp]}
            isBook={isBook}
          />
        ) : (
          <>
            <ul className="space-y-4">
              {outcome.winners.map((entry, i) => (
                <Featured key={i} entry={entry} isBook={isBook} />
              ))}
            </ul>
            {secondPlace.length > 0 && (
              <p className="text-muted-foreground text-sm">
                <span className="text-foreground font-bold">Runners-up: </span>
                {secondPlace
                  .map((entry) => `${entry.name} (${entry.stat})`)
                  .join(" · ")}
              </p>
            )}
          </>
        )}

        <details className="group text-dark-500 text-xs">
          <summary className="flex min-h-11 cursor-pointer items-center gap-1 font-bold select-none [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon
              className="size-3.5 transition-transform group-open:rotate-90 motion-reduce:transition-none"
              aria-hidden
            />
            How it&apos;s worked out
          </summary>
          <p className="mt-1">{award.description}</p>
        </details>
      </div>
    </Card>
  );
}

/** A winner: the name large, then the stat and its detail. */
function Featured({
  entry,
  isBook,
}: {
  entry: YearReviewEntry;
  isBook: boolean;
}) {
  return (
    <li className="flex items-center gap-4">
      {isBook && (
        <BookCover coverUrl={entry.coverUrl} title={entry.name} size="sm" />
      )}
      <div className="min-w-0">
        <p className="text-xl leading-snug font-bold">{entry.name}</p>
        <p className="text-base">{entry.stat}</p>
        {entry.detail && (
          <p className="text-muted-foreground text-sm">{entry.detail}</p>
        )}
      </div>
    </li>
  );
}

/**
 * 1st, 2nd and 3rd. Only first place gets its detail, so the card stays
 * short and the runners-up don't get picked apart.
 */
function Podium({
  entries,
  isBook,
}: {
  entries: YearReviewEntry[];
  isBook: boolean;
}) {
  return (
    <ol className="space-y-3">
      {entries.map((entry, i) => {
        const first = entry.place === 1;
        return (
          <li key={i} className="flex items-center gap-3">
            <span
              className={cn(
                "font-display flex shrink-0 items-center justify-center rounded-full",
                first
                  ? "bg-rust-600 text-cream-50 size-10 text-lg"
                  : entry.place === 2
                    ? "bg-sage-200 text-sage-800 size-8 text-sm"
                    : "bg-cream-200 text-dark-600 size-8 text-sm"
              )}
            >
              <span className="sr-only">{PLACE[entry.place - 1]} place: </span>
              <span aria-hidden>{entry.place}</span>
            </span>
            {isBook && (
              <BookCover
                coverUrl={entry.coverUrl}
                title={entry.name}
                size={first ? "sm" : "xs"}
              />
            )}
            <div className="min-w-0">
              <p
                className={cn(
                  "leading-snug font-bold",
                  first ? "text-xl" : "text-base"
                )}
              >
                {entry.name}
              </p>
              <p
                className={
                  first ? "text-base" : "text-muted-foreground text-sm"
                }
              >
                {entry.stat}
              </p>
              {first && entry.detail && (
                <p className="text-muted-foreground text-sm">{entry.detail}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
