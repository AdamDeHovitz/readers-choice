"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CheckIcon, HeartIcon, Undo2Icon, XIcon } from "lucide-react";
import {
  actOnTopCard,
  cardKey,
  deckProgress,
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
  onVote,
}: {
  bookClubId: string;
  cards: Card[];
  /** An answer was given or taken back, so the club's ranking may change. */
  onVote: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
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
    setDeck(syncDeck(deck, cards));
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
    // Neither does a refusal (say, the theme was deleted) bring one back.
    if (
      !result.success &&
      result.code !== "refused" &&
      vote &&
      latestWrite.current.get(cardKey(card)) === write
    ) {
      setDeck((now) => returnCard(now, card));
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
    setDeck(undoLastAction(deck));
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
        className="group/deck mx-auto max-w-md space-y-4 rounded-3xl outline-none focus-visible:ring-0"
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
            <EmptyState
              icon={<CheckIcon />}
              title="You're all caught up"
              description="New themes will show up here as members suggest them."
            />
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

        {top && (
          <div className="grid grid-cols-2 gap-3 pt-2">
            <Button
              variant="outline"
              size="lg"
              className="px-3"
              onClick={() => act("not_interested")}
            >
              <XIcon aria-hidden />
              {THEME_VOTE_LABELS.not_interested}
              <Key label="Left arrow">←</Key>
            </Button>
            <Button
              size="lg"
              className="px-3"
              onClick={() => act("interested")}
            >
              <HeartIcon aria-hidden />
              {THEME_VOTE_LABELS.interested}
              <Key label="Right arrow">→</Key>
            </Button>
          </div>
        )}

        <div className="flex min-h-11 items-center justify-between gap-1">
          <Button
            variant="ghost"
            className={cn("px-2", deck.history.length === 0 && "invisible")}
            onClick={undo}
          >
            <Undo2Icon aria-hidden />
            Undo
            <Key label="Control or Command Z">⌘/Ctrl Z</Key>
          </Button>
          {top && (
            <>
              <p className="text-muted-foreground text-center text-sm">
                {deckProgress(deck)}
              </p>
              <Button
                variant="ghost"
                className={cn("px-2", !next && "invisible")}
                onClick={() => act("skip")}
              >
                Skip
                {/* ↓ only skips with focus in the deck; elsewhere it scrolls. */}
                <Key
                  label="Down arrow"
                  className="opacity-0 group-focus-within/deck:opacity-100"
                >
                  ↓
                </Key>
              </Button>
            </>
          )}
        </div>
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
  const vote: ThemeVote = dx > 0 ? "interested" : "not_interested";
  return (
    <span
      aria-hidden
      style={{ opacity: Math.min(Math.abs(dx) / 90, 1) }}
      className={cn(
        "bg-cream-50 text-dark-900 absolute bottom-4 flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold shadow-md [&_svg]:size-4",
        dx > 0 ? "left-8" : "right-5"
      )}
    >
      {dx > 0 ? <HeartIcon className="text-rust-600" /> : <XIcon />}
      {THEME_VOTE_LABELS[vote]}
    </span>
  );
}

/** A keyboard hint, only where there's likely a keyboard. */
function Key({
  children,
  label,
  className,
}: {
  children: ReactNode;
  /** What a screen reader says, for symbols. */
  label?: string;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "font-inria hidden rounded-md border border-current/30 px-1.5 text-xs leading-5 font-normal pointer-fine:inline-block",
        className
      )}
    >
      {label ? (
        <>
          <span aria-hidden>{children}</span>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        children
      )}
    </kbd>
  );
}
