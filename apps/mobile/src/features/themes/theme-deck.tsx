import { useRef, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
} from "react-native";
import type { OutputOf } from "@readers-choice/contract/operation";
import { listThemes, setThemeVote } from "@readers-choice/contract/themes";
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
import {
  THEME_VOTE_LABELS,
  withVote,
  type ThemeVote,
} from "@readers-choice/core/themes";
import { OperationError } from "@/api/operation-error";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { EmptyState } from "@/components/empty-state";
import { Icon, type IconName } from "@/components/icon";
import { Text } from "@/components/text";
import { colors, radius, space } from "@/theme";
import { LeavingCard, SwipeCard } from "./swipe-card";
import { ThemeCard } from "./theme-card";

/**
 * The themes the member hasn't answered, one card at a time: swipe, or use
 * the buttons.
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
  const [deck, setDeck] = useState(() => startDeck(cards));
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<
    { id: number; card: Card; vote: ThemeVote; from: number }[]
  >([]);
  const nextLeavingId = useRef(0);
  // The club's list shows the answer at once. A starter isn't in it by id, and
  // a failed undo can't say what to restore, so those wait for the refetch.
  const { mutateAsync } = useOperationMutation(setThemeVote, {
    query: listThemes,
    queryInput: { bookClubId },
    update: (data: OutputOf<typeof listThemes>, { theme, vote }) =>
      "themeId" in theme
        ? { themes: withVote(data.themes, theme.themeId, vote) }
        : data,
    undo: (data: OutputOf<typeof listThemes>, { theme, vote }) =>
      "themeId" in theme && vote
        ? { themes: withVote(data.themes, theme.themeId, null) }
        : data,
  });

  // Every answer refetches `cards`: pick up what changed elsewhere.
  const [seenCards, setSeenCards] = useState(cards);
  if (cards !== seenCards) {
    setSeenCards(cards);
    setDeck(syncDeck(deck, cards));
  }

  // One card's writes go out in order, so an undo can't overtake its answer.
  const saving = useRef(new Map<string, Promise<void>>());
  // Which write is each card's latest: an older one's failure is moot.
  const latestWrite = useRef(new Map<string, symbol>());
  function save(card: Card, vote: ThemeVote | null) {
    onVote();
    setError(null);
    const key = cardKey(card);
    const id = Symbol();
    latestWrite.current.set(key, id);
    const write = async () => {
      try {
        await mutateAsync({ bookClubId, theme: card.theme, vote });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
        // A failed undo leaves the card on top, to be answered again. A
        // refusal (say, the theme was deleted) doesn't bring one back.
        const refused =
          cause instanceof OperationError && cause.code === "refused";
        if (vote && !refused && latestWrite.current.get(key) === id) {
          setDeck((now) => returnCard(now, card));
        }
      }
    };
    const earlier = saving.current.get(key) ?? Promise.resolve();
    saving.current.set(key, earlier.then(write));
  }

  const [top, next] = deck.queue;

  function act(action: DeckAction, from = 0) {
    if (!top) return;
    const after = actOnTopCard(deck, action);
    setDeck(after);
    const upNext = after.queue[0];
    AccessibilityInfo.announceForAccessibility(
      upNext ? `Next: ${upNext.name}` : "That was the last one."
    );
    if (action === "skip") return;
    const id = nextLeavingId.current++;
    setLeaving((now) => [...now, { id, card: top, vote: action, from }]);
    save(top, action);
  }

  function undo() {
    const last = deck.history.at(-1);
    if (!last) return;
    setDeck(undoLastAction(deck));
    setLeaving([]);
    AccessibilityInfo.announceForAccessibility(`Back to ${last.card.name}`);
    if (last.action !== "skip") save(last.card, null);
  }

  return (
    <View style={styles.deck}>
      {error && <Alert message={error} />}
      {/* Leaving cards fly over the buttons. */}
      <View style={styles.pile}>
        {next && (
          <View
            style={styles.behind}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <ThemeCard card={next} />
          </View>
        )}
        {top ? (
          <SwipeCard key={cardKey(top)} card={top} onSwipe={act} />
        ) : (
          <EmptyState
            title="You're all caught up"
            description="New themes will show up here as members suggest them."
          />
        )}
        {leaving.map(({ id, card, vote, from }) => (
          <LeavingCard
            key={id}
            card={card}
            vote={vote}
            from={from}
            onGone={() =>
              setLeaving((now) => now.filter((other) => other.id !== id))
            }
          />
        ))}
      </View>

      {top && (
        <View style={styles.answers}>
          <AnswerButton
            vote="not_interested"
            icon="close"
            onPress={() => act("not_interested")}
          />
          <AnswerButton
            vote="interested"
            icon="heart"
            onPress={() => act("interested")}
          />
        </View>
      )}

      <View style={styles.status}>
        <View style={styles.side}>
          {deck.history.length > 0 && (
            <QuietButton icon="arrow-undo" label="Undo" onPress={undo} />
          )}
        </View>
        {top && (
          <Text variant="caption" muted>
            {deckProgress(deck)}
          </Text>
        )}
        <View style={[styles.side, styles.right]}>
          {next && <QuietButton label="Skip" onPress={() => act("skip")} />}
        </View>
      </View>
    </View>
  );
}

function AnswerButton({
  vote,
  icon,
  ...props
}: PressableProps & { vote: ThemeVote; icon: IconName }) {
  const primary = vote === "interested";
  const color = primary ? colors.primaryForeground : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={THEME_VOTE_LABELS[vote]}
      style={({ pressed }) => [
        styles.answer,
        primary ? styles.yes : styles.no,
        pressed && styles.pressed,
      ]}
      {...props}
    >
      <Icon name={icon} size={18} color={color} />
      <Text variant="bodyBold" style={{ color }}>
        {THEME_VOTE_LABELS[vote]}
      </Text>
    </Pressable>
  );
}

function QuietButton({
  icon,
  label,
  ...props
}: PressableProps & { icon?: IconName; label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.quiet, pressed && styles.pressed]}
      {...props}
    >
      {icon && <Icon name={icon} size={16} color={colors.mutedForeground} />}
      <Text variant="bodyBold" muted>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  deck: { gap: space[3] },
  status: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pile: { zIndex: 1 },
  behind: {
    ...StyleSheet.absoluteFill,
    opacity: 0.6,
    transform: [{ translateY: 12 }, { scale: 0.95 }],
  },
  answers: { flexDirection: "row", gap: space[3], marginTop: space[3] },
  answer: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[2],
    borderRadius: radius.md,
  },
  yes: { backgroundColor: colors.primary },
  no: {
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  side: { flex: 1, alignItems: "flex-start" },
  right: { alignItems: "flex-end" },
  quiet: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    paddingHorizontal: space[3],
  },
  pressed: { opacity: 0.6 },
});
