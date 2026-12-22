"use client";

import { useState } from "react";
import { SparklesIcon } from "lucide-react";
import type { ClubTheme } from "@readers-choice/contract/themes";
import type { ThemeCard } from "@readers-choice/core/theme-deck";
import { ThemeBallot } from "@/components/themes/theme-ballot";
import { ThemeDeck } from "@/components/themes/theme-deck";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/page-header";

/** The deck of themes to answer, and the club's ranking it feeds. */
export function ThemeBoard({
  bookClubId,
  cards,
  ballot,
}: {
  bookClubId: string;
  cards: ThemeCard[];
  /** The themes still up for a vote, best score first. */
  ballot: ClubTheme[];
}) {
  // Answering in the list holds its order still, so rows don't jump away
  // from the pointer. Answering in the deck lets it re-rank.
  const [heldOrder, setHeldOrder] = useState<string[] | null>(null);

  return (
    <>
      <Section
        title="Interested?"
        description="The club sees totals, not who picked what."
      >
        <ThemeDeck
          bookClubId={bookClubId}
          cards={cards}
          onVote={() => setHeldOrder(null)}
        />
      </Section>

      <Section
        title="Top themes"
        description="Ranked by members interested, minus members who aren't."
      >
        {ballot.length > 0 ? (
          <ThemeBallot
            bookClubId={bookClubId}
            themes={ballot}
            heldOrder={heldOrder}
            onHoldOrder={setHeldOrder}
          />
        ) : (
          <EmptyState
            icon={<SparklesIcon />}
            title="No top themes yet"
            description="Themes land here when a member suggests one or is interested in an idea above."
          />
        )}
      </Section>
    </>
  );
}
