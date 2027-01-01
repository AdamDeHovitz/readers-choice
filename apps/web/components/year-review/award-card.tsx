import type { ReactNode } from "react";
import type {
  YearReviewAward,
  YearReviewEntry,
} from "@readers-choice/contract/year-review";
import {
  nextPlace,
  REVEALS_LABEL,
} from "@readers-choice/core/year-review/display";
import { ChevronRightIcon } from "lucide-react";
import { BookCover } from "@/components/books/book-cover";
import { BookLink } from "@/components/books/book-link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AwardControls } from "./award-controls";

const PLACE = ["1st", "2nd", "3rd"];
const MEDAL = [
  "bg-rust-600 text-cream-50 size-10 text-lg",
  "bg-sage-200 text-muted-foreground size-8 text-sm",
  "bg-cream-200 text-dark-600 size-8 text-sm",
];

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

  return (
    <Card className="gap-4 px-5">
      <div className="flex items-start justify-between gap-3">
        <h3
          className={cn(
            "font-display min-w-0 pt-1 text-2xl leading-tight text-balance",
            muted && "text-muted-foreground"
          )}
        >
          {award.title}
        </h3>
        {canEdit && (
          <AwardControls award={award} bookClubId={bookClubId} year={year} />
        )}
      </div>

      <div className={cn("space-y-4", muted && "text-muted-foreground")}>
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

        <Outcome award={award} bookClubId={bookClubId} />

        <details className="group text-subtle-foreground text-xs">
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

/** Who won, or why nobody has yet. */
function Outcome({
  award,
  bookClubId,
}: {
  award: YearReviewAward;
  bookClubId: string;
}) {
  const { outcome } = award;
  const isBook = award.kind === "book";
  if (outcome.status !== "ready") {
    return <p className="text-muted-foreground text-sm">{outcome.reason}</p>;
  }
  if (award.display === "podium") {
    return (
      <Podium
        entries={[...outcome.winners, ...outcome.runnersUp]}
        isBook={isBook}
        bookClubId={bookClubId}
      />
    );
  }
  // A passing mention: just the next place, all of it if tied.
  const secondPlace = nextPlace(outcome.runnersUp);
  return (
    <>
      <ul className="space-y-4">
        {outcome.winners.map((entry, i) => (
          <Featured
            key={i}
            entry={entry}
            isBook={isBook}
            bookClubId={bookClubId}
          />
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
  );
}

/** A winner: the name large, then the stat and its detail. */
function Featured({
  entry,
  isBook,
  bookClubId,
}: {
  entry: YearReviewEntry;
  isBook: boolean;
  bookClubId: string;
}) {
  return (
    <li>
      <Entry entry={entry} bookClubId={bookClubId} className="gap-4">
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
      </Entry>
    </li>
  );
}

/** An entry's row, which opens the book when it's about one. */
function Entry({
  entry,
  bookClubId,
  className,
  children,
}: {
  entry: YearReviewEntry;
  bookClubId: string;
  className: string;
  children: ReactNode;
}) {
  const row = cn("flex items-center", className);
  if (!entry.bookId) return <div className={row}>{children}</div>;
  return (
    <BookLink bookClubId={bookClubId} bookId={entry.bookId} className={row}>
      {children}
    </BookLink>
  );
}

/**
 * 1st, 2nd and 3rd. Only first place gets its detail, so the card stays
 * short and the runners-up don't get picked apart.
 */
function Podium({
  entries,
  isBook,
  bookClubId,
}: {
  entries: YearReviewEntry[];
  isBook: boolean;
  bookClubId: string;
}) {
  return (
    <ol className="space-y-3">
      {entries.map((entry, i) => {
        const first = entry.place === 1;
        return (
          <li key={i}>
            <Entry entry={entry} bookClubId={bookClubId} className="gap-3">
              <span
                className={cn(
                  "font-display flex shrink-0 items-center justify-center rounded-full",
                  MEDAL[entry.place - 1]
                )}
              >
                <span className="sr-only">
                  {PLACE[entry.place - 1]} place:{" "}
                </span>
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
                  <p className="text-muted-foreground text-sm">
                    {entry.detail}
                  </p>
                )}
              </div>
            </Entry>
          </li>
        );
      })}
    </ol>
  );
}
