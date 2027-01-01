import { areThemesFuzzyMatch } from "./fuzzy-match";
import { themeScore, type ThemeVote } from "./themes";
import { count } from "./plural";

/**
 * The theme deck: one card at a time, which a member says yes or no to.
 * `themeDeck` picks the cards on the server; the `DeckState` functions track
 * a sitting on the client, the same way in both apps.
 */

/** Which theme an answer is about. A starter has no id until someone answers. */
export type ThemeRef = { themeId: string } | { starterKey: string };

interface DeckTheme {
  id: string;
  name: string;
  pitch: string | null;
  submittedBy: { id: string; name: string; image: string | null } | null;
  /** The starter it began as, even if a member has since suggested it. */
  starterKey: string | null;
  /** Whether it's still just a starter, with no member behind it. */
  isStarter: boolean;
  /** Not to be dealt, but still taken: no starter like it is offered. */
  isHidden: boolean;
  createdAt: string | null;
  upvoteCount: number;
  voteCount: number;
  userVote: ThemeVote | null;
  timesUsed: number;
}

interface Starter {
  key: string;
  name: string;
  pitch: string;
  aliases: readonly string[];
}

export interface ThemeCard {
  theme: ThemeRef;
  name: string;
  pitch: string | null;
  /** Null for a starter, or if whoever suggested it is gone. */
  submittedBy: DeckTheme["submittedBy"];
}

/**
 * The themes one member hasn't answered yet, in the order to show them:
 *
 * 1. Members' suggestions, the ones with the fewest answers first, so every
 *    suggestion gets heard.
 * 2. Starters, the club's favorites first, then in list order. Everyone gets
 *    the same order so that answers land on the same few themes and add up.
 *
 * Starters like a theme the club already has are left out. To order by a
 * member's taste later, change this function: it only decides what they see
 * next, never how the club's themes rank.
 */
export function themeDeck(
  themes: readonly DeckTheme[],
  starters: readonly Starter[]
): ThemeCard[] {
  const waiting = themes.filter(
    (theme) =>
      !theme.isHidden && theme.timesUsed === 0 && theme.userVote === null
  );
  const suggestions = waiting
    .filter((theme) => !theme.isStarter)
    .sort(
      (a, b) =>
        a.voteCount - b.voteCount ||
        Date.parse(b.createdAt ?? "0") - Date.parse(a.createdAt ?? "0")
    )
    .map((theme) => ({
      theme: { themeId: theme.id },
      name: theme.name,
      pitch: theme.pitch,
      submittedBy: theme.submittedBy,
    }));

  const byStarterKey = new Map(themes.map((t) => [t.starterKey, t]));
  const clubNames = themes
    .filter((theme) => theme.starterKey === null)
    .map((theme) => theme.name);
  const offered = starters
    .filter((starter) => {
      const theme = byStarterKey.get(starter.key);
      if (theme) return theme.isStarter && waiting.includes(theme);
      return ![starter.name, ...starter.aliases].some((name) =>
        clubNames.some((clubName) => areThemesFuzzyMatch(name, clubName))
      );
    })
    .map((starter) => {
      const theme = byStarterKey.get(starter.key);
      return {
        score: theme ? themeScore(theme) : 0,
        card: {
          theme: { starterKey: starter.key },
          name: theme?.name ?? starter.name,
          pitch: theme ? theme.pitch : starter.pitch,
          submittedBy: null,
        },
      };
    })
    // Sorting is stable, so equal scores stay in list order. A starter others
    // turned down isn't pushed back: this member may feel differently.
    .sort((a, b) => Math.max(b.score, 0) - Math.max(a.score, 0))
    .map(({ card }) => card);

  return [...suggestions, ...offered];
}

export function isStarterCard(card: ThemeCard): boolean {
  return "starterKey" in card.theme;
}

/**
 * The club home's nudge, or null for none. Only members' suggestions count:
 * there are always more starters, and a nudge that never clears is noise.
 */
export function themesWaiting(cards: readonly ThemeCard[]): string | null {
  const waiting = cards.filter((card) => !isStarterCard(card)).length;
  return waiting === 0 ? null : `${count(waiting, "theme")} to answer`;
}

/** A stable id for a card, the same before and after someone answers it. */
export function cardKey({ theme }: Pick<ThemeCard, "theme">): string {
  return "themeId" in theme ? theme.themeId : `starter:${theme.starterKey}`;
}

/** What a member can do with the top card. */
export type DeckAction = ThemeVote | "skip";

export interface DeckState {
  /** Cards still to answer, the top one first. */
  queue: readonly ThemeCard[];
  /** What was done this sitting, oldest first, for undo. */
  history: readonly {
    card: ThemeCard;
    action: DeckAction;
    /** The server has stopped offering the card, so it has the answer. */
    confirmed?: boolean;
  }[];
  /** Cards put back that the server may not offer again yet. */
  returned: readonly string[];
  /** The top card, if the server refused its answer: its theme may be gone. */
  unsaved?: string;
}

export function startDeck(cards: readonly ThemeCard[]): DeckState {
  return { queue: cards, history: [], returned: [] };
}

/** Answer the top card, or skip it to the back of the deck. */
export function actOnTopCard(state: DeckState, action: DeckAction): DeckState {
  const [card, ...rest] = state.queue;
  if (!card) return state;
  return {
    ...state,
    queue: action === "skip" ? [...rest, card] : rest,
    history: [...state.history, { card, action }],
  };
}

/** Take back the last action: its card returns to the top. */
export function undoLastAction(state: DeckState): DeckState {
  const last = state.history.at(-1);
  if (!last) return state;
  return {
    queue: [last.card, ...without(state.queue, last.card)],
    history: state.history.slice(0, -1),
    returned: [...state.returned, cardKey(last.card)],
  };
}

/**
 * Put a card back on top because its answer wasn't saved. The next
 * `syncDeck` drops it if the server doesn't offer it, e.g. a deleted theme.
 */
export function returnCard(state: DeckState, card: ThemeCard): DeckState {
  return {
    ...state,
    queue: [card, ...without(state.queue, card)],
    history: state.history.filter(
      (entry) => cardKey(entry.card) !== cardKey(card)
    ),
    unsaved: cardKey(card),
  };
}

/**
 * Bring a sitting up to date with the cards the server offers now. It may
 * have been read before the latest answer or undo landed, so:
 *
 * - A card it still offers takes its latest name and pitch.
 * - A card it no longer offers was answered elsewhere or deleted: drop it,
 *   unless it was only just put back. The top card stays, because the member
 *   may be reading or swiping it, unless they answered it in the club's list
 *   (`answered`, theme names) or the server already refused their answer.
 * - A card it offers again after confirming the answer was taken back
 *   elsewhere (e.g. in the club's list): deal it again.
 * - New suggestions go ahead of the starters, but behind the top card, which
 *   mustn't change under the member's finger.
 */
export function syncDeck(
  state: DeckState,
  cards: readonly ThemeCard[],
  answered: readonly string[] = []
): DeckState {
  const offered = new Map(cards.map((card) => [cardKey(card), card]));
  const keep = (card: ThemeCard) =>
    offered.has(cardKey(card)) || state.returned.includes(cardKey(card));
  const keepOnTop = (card: ThemeCard) =>
    cardKey(card) !== state.unsaved && !answered.includes(card.name);

  const queue = state.queue
    .filter((card, index) => keep(card) || (index === 0 && keepOnTop(card)))
    .map((card) => offered.get(cardKey(card)) ?? card);
  const history = state.history
    .filter(({ card, action, confirmed }) =>
      action === "skip"
        ? keep(card)
        : !(confirmed && offered.has(cardKey(card)))
    )
    .map((entry) =>
      entry.action === "skip" || offered.has(cardKey(entry.card))
        ? entry
        : { ...entry, confirmed: true }
    );

  const known = new Set(
    [...queue, ...history.map((entry) => entry.card)].map(cardKey)
  );
  const added = cards.filter((card) => !known.has(cardKey(card)));
  const [top, ...rest] = queue;
  const firstStarter = rest.findIndex(isStarterCard);
  const at = firstStarter === -1 ? rest.length : firstStarter;
  return {
    queue: [
      ...(top ? [top] : []),
      ...rest.slice(0, at),
      ...added.filter((card) => !isStarterCard(card)),
      ...rest.slice(at),
      ...added.filter(isStarterCard),
    ],
    history,
    returned: state.returned.filter((key) => !offered.has(key)),
  };
}

/** The themes a member has answered, by name, for `syncDeck`. */
export function answeredThemes(
  themes: readonly { name: string; userVote: ThemeVote | null }[]
): string[] {
  return themes.filter((theme) => theme.userVote).map((theme) => theme.name);
}

function without(cards: readonly ThemeCard[], card: ThemeCard): ThemeCard[] {
  return cards.filter((other) => cardKey(other) !== cardKey(card));
}

/** A drag past this many px, or a flick this fast (px/s), counts as a swipe. */
const SWIPE_DISTANCE = 90;
const SWIPE_VELOCITY = 600;
/** A flick still has to travel this far, so a jittery tap isn't one. */
const FLICK_DISTANCE = 24;

/** The answer a horizontal drag means when let go, or null to spring back. */
export function swipeVote(dx: number, velocityX: number): ThemeVote | null {
  const flicked =
    Math.abs(velocityX) >= SWIPE_VELOCITY &&
    Math.abs(dx) >= FLICK_DISTANCE &&
    Math.sign(velocityX) === Math.sign(dx);
  // Dragged out but flung back: they changed their mind.
  const flungBack =
    Math.abs(velocityX) >= SWIPE_VELOCITY &&
    Math.sign(velocityX) !== Math.sign(dx);
  if (flungBack || (!flicked && Math.abs(dx) < SWIPE_DISTANCE)) return null;
  return dx > 0 ? "interested" : "not_interested";
}
