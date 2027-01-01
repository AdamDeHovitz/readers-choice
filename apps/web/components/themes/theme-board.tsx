"use client";

import { useState } from "react";
import { SparklesIcon } from "lucide-react";
import { listThemes, type ClubTheme } from "@readers-choice/contract/themes";
import {
  answeredThemes,
  type ThemeCard,
} from "@readers-choice/core/theme-deck";
import { themeBallot } from "@readers-choice/core/themes";
import { ThemeBallot } from "@/components/themes/theme-ballot";
import { ThemeDeck } from "@/components/themes/theme-deck";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/page-header";
import { useLiveRefresh } from "@/hooks/use-live-refresh";

/** The deck of themes to answer, and the club's ranking it feeds. */
export function ThemeBoard({
  bookClubId,
  cards,
  themes,
}: {
  bookClubId: string;
  cards: ThemeCard[];
  /** All the club's themes. */
  themes: ClubTheme[];
}) {
  // The deck's cards change only when the club's themes do.
  useLiveRefresh(listThemes, { bookClubId }, { themes });
  const ballot = themeBallot(themes);
  // Answering in the list holds its order still, so rows don't jump away
  // from the pointer. Answering in the deck lets it re-rank.
  const [heldOrder, setHeldOrder] = useState<string[] | null>(null);

  return (
    <>
      <Section title="Interested?">
        <ThemeDeck
          bookClubId={bookClubId}
          cards={cards}
          answered={answeredThemes(themes)}
          onVote={() => setHeldOrder(null)}
        />
      </Section>

      <Section title="Top themes">
        {ballot.length > 0 ? (
          <ThemeBallot
            bookClubId={bookClubId}
            themes={ballot}
            heldOrder={heldOrder}
            onHoldOrder={setHeldOrder}
          />
        ) : (
          <EmptyState icon={<SparklesIcon />} title="No top themes yet" />
        )}
      </Section>
    </>
  );
}
