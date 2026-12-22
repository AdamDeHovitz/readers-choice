import type { ThemeCard as Card } from "@readers-choice/core/theme-deck";
import { isStarterCard } from "@readers-choice/core/theme-deck";
import { cn } from "@/lib/utils";
import { Suggester } from "./suggester";

/**
 * One theme as a cloth-bound book: rust for a member's suggestion, sage for
 * a starter idea.
 */
export function ThemeCard({
  card,
  className,
}: {
  card: Card;
  className?: string;
}) {
  const starter = isStarterCard(card);
  return (
    <div
      className={cn(
        "relative flex h-full min-h-56 flex-col justify-between gap-6 overflow-hidden rounded-3xl py-6 pr-6 pl-10 shadow-md select-none sm:min-h-72 sm:py-7",
        starter ? "bg-sage-600 text-dark-900" : "bg-rust-600 text-cream-50",
        className
      )}
    >
      {/* The book's spine. */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-0 left-0 w-4 border-r",
          starter
            ? "bg-sage-700 border-dark-900/15"
            : "bg-rust-700 border-cream-50/20"
        )}
      />
      <div className="space-y-3">
        <h3 className="font-display text-3xl leading-tight text-balance break-words">
          {card.name}
        </h3>
        {card.pitch && (
          <p className="text-base leading-relaxed whitespace-pre-line">
            {card.pitch}
          </p>
        )}
      </div>
      {starter ? (
        <p className="text-sm">An idea from Readers&apos; Choice</p>
      ) : (
        card.submittedBy && (
          <Suggester person={card.submittedBy} className="text-sm" />
        )
      )}
    </div>
  );
}
