"use client";

import { useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, HeartIcon, XIcon } from "lucide-react";
import {
  actOnTopCard,
  cardKey,
  returnCard,
  startDeck,
  syncDeck,
  undoLastAction,
  type DeckAction,
  type ThemeCard as Card,
} from "@readers-choice/core/theme-deck";
import { THEME_VOTE_LABELS, type ThemeVote } from "@readers-choice/core/themes";
import { setThemeVote } from "@/app/actions/themes";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useAction } from "@/hooks/use-action";
import { useDeckKeys } from "@/hooks/use-deck-keys";
import { useSwipe } from "@/hooks/use-swipe";
import { cn } from "@/lib/utils";
import { ThemeCard } from "./theme-card";

/** A card on its way out, drawn over the deck until its animation ends. */
interface LeavingCard {
  id: number;
  card: Card;
  vote: ThemeVote;
  /** Where the drag let go of it. */
  dx: number;
}

/**
 * The themes the viewer hasn't answered, one card at a time. Swipe, press a
 * button, or use the arrow keys (`useDeckKeys`).
 */
export function ThemeDeck({
  bookClubId,
  cards,
  answered,
  onVote,
}: {
  bookClubId: string;
  cards: Card[];
  /** Names of the club's themes the member has answered. */
  answered: string[];
  /** An answer was given or taken back, so the club's ranking may change. */
  onVote: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [deck, setDeck] = useState(() => startDeck(cards));
  const [announcement, setAnnouncement] = useState("");
  const [leaving, setLeaving] = useState<LeavingCard[]>([]);
  const nextLeavingId = useRef(0);
  // The action's response re-renders the page, so no extra refresh.
  const { run, error } = useAction(setThemeVote, { refresh: false });

  // Every answer brings a fresh `cards`: pick up what changed elsewhere.
  const [seenCards, setSeenCards] = useState(cards);
  if (cards !== seenCards) {
    setSeenCards(cards);
    setDeck(syncDeck(deck, cards, answered));
  }

  const [top, next] = deck.queue;

  // Which write is each card's latest: an older one's failure is moot.
  const latestWrite = useRef(new Map<string, symbol>());
  async function save(card: Card, vote: ThemeVote | null) {
    const write = Symbol();
    latestWrite.current.set(cardKey(card), write);
    onVote();
    const result = await run({ bookClubId, theme: card.theme, vote });
    // A failed undo leaves the card on top, where it can be answered again.
    if (
      !result.success &&
      vote &&
      latestWrite.current.get(cardKey(card)) === write
    ) {
      setDeck((now) => returnCard(now, card));
      // Perhaps the theme was deleted: fresh cards settle whether it stays.
      if (result.code === "refused") router.refresh();
    }
  }

  function act(action: DeckAction, dx = 0) {
    if (!top) return;
    const after = actOnTopCard(deck, action);
    setDeck(after);
    const upNext = after.queue[0];
    // The buttons are about to go; keep keyboard focus in the deck.
    if (!upNext) root.current?.focus({ preventScroll: true });
    const said = action === "skip" ? "Skipped" : THEME_VOTE_LABELS[action];
    setAnnouncement(
      `${said}: ${top.name}. ${upNext ? `Next: ${upNext.name}` : "That was the last one."}`
    );
    if (action === "skip") return;
    const id = nextLeavingId.current++;
    setLeaving((now) => [...now, { id, card: top, vote: action, dx }]);
    void save(top, action);
  }

  function undo() {
    const last = deck.history.at(-1);
    if (!last) return;
    const before = undoLastAction(deck);
    setDeck(before);
    // Undo is about to hide; keep keyboard focus in the deck.
    if (before.history.length === 0) {
      root.current?.focus({ preventScroll: true });
    }
    setLeaving([]);
    setAnnouncement(`Undone. Back to ${last.card.name}`);
    if (last.action !== "skip") void save(last.card, null);
  }

  const { dx, handlers } = useSwipe(top ? cardKey(top) : null, act);
  useDeckKeys(root, { onAction: act, onUndo: undo });

  return (
    // Clipped so a card flying out doesn't make the page scroll sideways.
    <div className="-mx-4 overflow-x-clip px-4">
      <div
        ref={root}
        role="group"
        aria-label="Themes to answer"
        tabIndex={-1}
        className="mx-auto max-w-md space-y-4 rounded-3xl outline-none focus-visible:ring-0"
      >
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
        {error && <Alert variant="destructive">{error}</Alert>}

        <div className="relative grid">
          {top ? (
            // Keyed by theme, so the card behind grows into place when the
            // top one leaves. It's drawn first, underneath.
            [next, top].map(
              (card) =>
                card && (
                  <div
                    key={cardKey(card)}
                    inert={card !== top}
                    {...(card === top ? handlers : undefined)}
                    className={cn(
                      "relative [grid-area:1/1]",
                      dx === 0 &&
                        "transition duration-200 motion-reduce:transition-none",
                      card === top
                        ? "cursor-grab touch-pan-y active:cursor-grabbing"
                        : "opacity-60"
                    )}
                    style={{
                      transform:
                        card === top
                          ? dragTransform(dx)
                          : "translateY(12px) scale(0.95)",
                    }}
                  >
                    <ThemeCard card={card} />
                    {card === top && <Stamp dx={dx} />}
                  </div>
                )
            )
          ) : (
            <EmptyState icon={<CheckIcon />} title="You're all caught up" />
          )}

          {leaving.map(({ id, card, vote, dx: from }) => (
            <div
              key={id}
              aria-hidden
              className="animate-card-out pointer-events-none absolute inset-x-0 top-0 z-10"
              style={
                {
                  "--from": dragTransform(from),
                  "--to": dragTransform(vote === "interested" ? 560 : -560),
                } as CSSProperties
              }
              onAnimationEnd={() =>
                setLeaving((now) => now.filter((other) => other.id !== id))
              }
            >
              <ThemeCard card={card} />
              <Stamp dx={vote === "interested" ? 999 : -999} />
            </div>
          ))}
        </div>

        <DeckButtons
          answering={!!top}
          canSkip={!!next}
          canUndo={deck.history.length > 0}
          onAction={act}
          onUndo={undo}
        />
      </div>
    </div>
  );
}

function dragTransform(dx: number): string {
  return `translateX(${dx}px) rotate(${dx / 24}deg)`;
}

/** The answer a drag is heading for, fading in clear of the theme's name. */
function Stamp({ dx }: { dx: number }) {
  if (dx === 0) return null;
  return (
    <span
      aria-hidden
      style={{ opacity: Math.min(Math.abs(dx) / 90, 1) }}
      className={cn(
        "bg-cream-50 text-dark-900 absolute bottom-4 flex size-12 items-center justify-center rounded-full shadow-md [&_svg]:size-6",
        dx > 0 ? "left-8" : "right-5"
      )}
    >
      {dx > 0 ? (
        <HeartIcon className="text-rust-600 fill-current" />
      ) : (
        <XIcon />
      )}
    </span>
  );
}

/** Undo, the two answers and skip. Hidden ones keep their place in the row. */
function DeckButtons({
  answering,
  canSkip,
  canUndo,
  onAction,
  onUndo,
}: {
  /** Whether a card is waiting for an answer. */
  answering: boolean;
  canSkip: boolean;
  canUndo: boolean;
  onAction: (action: DeckAction) => void;
  onUndo: () => void;
}) {
  return (
    <div className="grid min-h-14 grid-cols-[1fr_auto_1fr] items-center pt-2">
      <Button
        variant="ghost"
        className={cn(
          "col-start-1 justify-self-start",
          !canUndo && "invisible"
        )}
        title="Undo (⌘Z or Ctrl+Z)"
        aria-keyshortcuts="Meta+Z Control+Z"
        onClick={onUndo}
      >
        Undo
      </Button>
      {answering && (
        <>
          <div className="flex items-center gap-3">
            <Key>←</Key>
            <AnswerButton vote="not_interested" onAnswer={onAction} />
            <AnswerButton vote="interested" onAnswer={onAction} />
            <Key>→</Key>
          </div>
          <Button
            variant="ghost"
            className={cn("justify-self-end", !canSkip && "invisible")}
            title="Skip (↓)"
            aria-keyshortcuts="ArrowDown"
            onClick={() => onAction("skip")}
          >
            Skip
          </Button>
        </>
      )}
    </div>
  );
}

function AnswerButton({
  vote,
  onAnswer,
}: {
  vote: ThemeVote;
  onAnswer: (vote: ThemeVote) => void;
}) {
  const yes = vote === "interested";
  const label = THEME_VOTE_LABELS[vote];
  return (
    <Button
      variant={yes ? "default" : "outline"}
      className="size-14 rounded-full sm:size-14 [&_svg:not([class*='size-'])]:size-6"
      aria-label={label}
      aria-keyshortcuts={yes ? "ArrowRight" : "ArrowLeft"}
      title={label}
      onClick={() => onAnswer(vote)}
    >
      {yes ? (
        <HeartIcon aria-hidden className="fill-current" />
      ) : (
        <XIcon aria-hidden />
      )}
    </Button>
  );
}

/** A keyboard hint, only where there's likely a keyboard. */
function Key({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden
      className="font-inria text-muted-foreground hidden text-sm pointer-fine:block"
    >
      {children}
    </kbd>
  );
}
