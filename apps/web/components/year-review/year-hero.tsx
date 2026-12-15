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
  const stats =
    numbers?.outcome.status === "ready" && (canEdit || !numbers.hidden)
      ? numbers.outcome.winners
      : [];

  // For members, a bold block with nothing but the year adds little.
  if (!canEdit && stats.length === 0) return null;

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

      {canEdit && numbers?.hidden && (
        <Badge className="bg-cream-50 text-rust-700 mt-3">
          Numbers hidden from members
        </Badge>
      )}
      {numbers?.note && (canEdit || !numbers.hidden) && (
        <p className="border-rust-300 mt-3 border-l-2 pl-3 text-base italic">
          {numbers.note}
        </p>
      )}

      {stats.length > 0 && (
        <dl
          className={cn(
            "mt-5 grid grid-cols-2 gap-3",
            numbers?.hidden && "opacity-60"
          )}
        >
          {stats.map((entry, i) => (
            <div key={i} className="bg-rust-700/60 rounded-2xl p-3">
              <dt className="font-display text-xl leading-tight break-words sm:text-2xl">
                {entry.name}
              </dt>
              <dd className="text-rust-100 mt-0.5 text-sm">{entry.stat}</dd>
            </div>
          ))}
        </dl>
      )}
      {canEdit && numbers?.outcome.status === "not_enough_data" && (
        <p className="text-rust-100 mt-3 text-sm">{numbers.outcome.reason}</p>
      )}
    </section>
  );
}
