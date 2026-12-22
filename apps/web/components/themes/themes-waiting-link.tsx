import Link from "next/link";
import { ChevronRightIcon, SparklesIcon } from "lucide-react";
import { themesWaiting, type ThemeCard } from "@readers-choice/core/theme-deck";

/** The club home's way into the theme deck, while suggestions await an answer. */
export function ThemesWaitingLink({
  bookClubId,
  cards,
}: {
  bookClubId: string;
  cards: ThemeCard[];
}) {
  const waiting = themesWaiting(cards);
  if (!waiting) return null;
  return (
    <Link
      href={`/book-clubs/${bookClubId}/themes`}
      className="border-border bg-card hover:bg-muted flex items-center gap-3 rounded-2xl border p-4 shadow-xs transition-colors"
    >
      <SparklesIcon aria-hidden className="text-primary size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{waiting}</span>
        <span className="text-muted-foreground block text-sm">
          Say which ones interest you
        </span>
      </span>
      <ChevronRightIcon
        aria-hidden
        className="text-muted-foreground size-5 shrink-0"
      />
    </Link>
  );
}
