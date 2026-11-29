import type {
  YearReviewAward,
  YearReviewEntry,
} from "@readers-choice/contract/year-review";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AwardControls } from "./award-controls";

const REVEALS_LABEL = {
  nominations: "Reveals who nominated which books",
  ballots: "Reveals how members voted",
} as const;

const KIND_LABEL: Record<YearReviewAward["kind"], string> = {
  club: "The club",
  book: "Books",
  member: "Members",
};

/** One award: its winners, runners-up and how it's worked out. */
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
    <Card className="gap-3 px-5">
      <div className="flex items-start justify-between gap-3">
        <div className={cn("min-w-0 space-y-1", muted && "opacity-60")}>
          <p className="text-rust-700 text-xs font-bold tracking-wide uppercase">
            {KIND_LABEL[award.kind]}
          </p>
          <h2 className="font-display text-2xl leading-tight text-balance">
            {award.title}
          </h2>
        </div>
        {canEdit && (
          <AwardControls award={award} bookClubId={bookClubId} year={year} />
        )}
      </div>

      <div className={cn("space-y-3", muted && "opacity-60")}>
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
        {award.note && <p className="text-base italic">{award.note}</p>}

        {outcome.status === "ready" ? (
          <>
            {award.kind === "club" ? (
              <dl className="grid grid-cols-2 gap-3">
                {outcome.winners.map((entry, i) => (
                  <div key={i} className="bg-muted rounded-xl p-3">
                    <dt className="font-display text-xl">{entry.name}</dt>
                    <dd className="text-muted-foreground text-sm">
                      {entry.stat}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <ul className="space-y-3">
                {outcome.winners.map((entry, i) => (
                  <Winner key={i} entry={entry} kind={award.kind} />
                ))}
              </ul>
            )}
            {outcome.runnersUp.length > 0 && (
              <p className="text-muted-foreground text-sm">
                <span className="text-foreground font-bold">Runners-up: </span>
                {outcome.runnersUp
                  .map((entry) => `${entry.name} (${entry.stat})`)
                  .join(" · ")}
              </p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground text-sm">{outcome.reason}</p>
        )}

        <p className="text-dark-500 text-xs">{award.description}</p>
      </div>
    </Card>
  );
}

function Winner({
  entry,
  kind,
}: {
  entry: YearReviewEntry;
  kind: YearReviewAward["kind"];
}) {
  return (
    <li className="flex items-center gap-3">
      {kind === "book" && (
        <BookCover coverUrl={entry.coverUrl} title={entry.name} size="xs" />
      )}
      <div className="min-w-0">
        <p className="text-lg leading-snug font-bold">{entry.name}</p>
        <p className="text-base">{entry.stat}</p>
        {entry.detail && (
          <p className="text-muted-foreground text-sm">{entry.detail}</p>
        )}
      </div>
    </li>
  );
}
