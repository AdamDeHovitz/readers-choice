import type { YearReviewAward } from "@readers-choice/contract/year-review";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { AwardControls } from "./award-controls";

/**
 * The page's one bold block: the year, with the club's numbers when that
 * award is shown and ready.
 */
export function YearHero({
  year,
  numbers,
  bookClubId,
  canEdit,
}: {
  year: number;
  /** The Year in Numbers award, if the viewer may see it. */
  numbers: YearReviewAward | undefined;
  bookClubId: string;
  canEdit: boolean;
}) {
  const visible = canEdit || !numbers?.hidden;

  // For members, a bold block with nothing but the year adds little.
  if (!canEdit && (!visible || !hasStats(numbers))) return null;

  return (
    <section className="bg-rust-600 text-cream-50 mb-10 rounded-3xl p-5 shadow-md sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2>
            <span className="text-rust-100 block text-xs font-bold tracking-wide uppercase">
              Year in review
            </span>
            <span className="font-display mt-1 block text-4xl sm:text-5xl">
              {year}
            </span>
          </h2>
          {numbers && (
            <p className="text-rust-100 mt-1 text-sm">{numbers.title}</p>
          )}
        </div>
        {canEdit && numbers && (
          <AwardControls
            award={numbers}
            bookClubId={bookClubId}
            year={year}
            inverse
          />
        )}
      </div>

      {visible && numbers && <Numbers award={numbers} />}
    </section>
  );
}

function hasStats(numbers: YearReviewAward | undefined): boolean {
  return (
    numbers?.outcome.status === "ready" && numbers.outcome.winners.length > 0
  );
}

/** The numbers, or for an admin (members see no block) why there are none. */
function Numbers({ award }: { award: YearReviewAward }) {
  const { hidden, note, outcome } = award;
  return (
    <>
      {hidden && (
        <Badge className="bg-cream-50 text-rust-700 mt-3">
          Numbers hidden from members
        </Badge>
      )}
      {note && (
        <p className="border-rust-300 mt-3 border-l-2 pl-3 text-base italic">
          {note}
        </p>
      )}
      {outcome.status === "ready" ? (
        <dl
          className={cn("mt-5 grid grid-cols-2 gap-3", hidden && "opacity-60")}
        >
          {outcome.winners.map((entry, i) => (
            <div key={i} className="bg-rust-700/60 rounded-2xl p-3">
              <dt className="font-display text-xl leading-tight break-words sm:text-2xl">
                {entry.name}
              </dt>
              <dd className="text-rust-100 mt-0.5 text-sm">{entry.stat}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-rust-100 mt-3 text-sm">{outcome.reason}</p>
      )}
    </>
  );
}
