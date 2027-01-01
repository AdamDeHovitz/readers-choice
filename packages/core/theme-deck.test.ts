import { describe, expect, it } from "vitest";
import {
  actOnTopCard,
  answeredThemes,
  cardKey,
  returnCard,
  startDeck,
  swipeVote,
  syncDeck,
  themeDeck,
  themesWaiting,
  undoLastAction,
  type ThemeCard,
} from "./theme-deck";

const theme = (id: string, over: object = {}) => ({
  id,
  name: `Theme ${id}`,
  pitch: null,
  submittedBy: { id: "u", name: "Uma", image: null },
  starterKey: null as string | null,
  createdAt: "2026-01-01",
  upvoteCount: 0,
  voteCount: 0,
  userVote: null as "interested" | "not_interested" | null,
  timesUsed: 0,
  isHidden: false,
  isStarter: "starterKey" in over,
  ...over,
});
const starter = (key: string, over = {}) => ({
  key,
  name: `Starter ${key}`,
  pitch: "Why not",
  aliases: [] as string[],
  ...over,
});
const keysOf = (cards: readonly ThemeCard[]) => cards.map(cardKey);

describe("themeDeck", () => {
  it("deals neither a hidden theme nor the starter it stands for", () => {
    const deck = themeDeck(
      [
        theme("a", { starterKey: "one", isStarter: false, isHidden: true }),
        theme("b", { name: "Starter two", isHidden: true }),
      ],
      [starter("one"), starter("two"), starter("three")]
    );
    expect(deck.map((card) => card.name)).toEqual(["Starter three"]);
  });

  it("asks about suggestions first, the least answered first, then newest", () => {
    const deck = themeDeck(
      [
        theme("answered-by-many", { voteCount: 5 }),
        theme("old"),
        theme("new", { createdAt: "2026-05-01" }),
      ],
      [starter("gothic")]
    );
    expect(keysOf(deck)).toEqual([
      "new",
      "old",
      "answered-by-many",
      "starter:gothic",
    ]);
  });

  it("leaves out themes the member answered or a meeting used", () => {
    const deck = themeDeck(
      [
        theme("yes", { userVote: "interested" }),
        theme("no", { userVote: "not_interested" }),
        theme("used", { timesUsed: 1 }),
        theme("s1", { starterKey: "answered", userVote: "not_interested" }),
        theme("s2", { starterKey: "read", timesUsed: 1 }),
      ],
      [starter("answered"), starter("read"), starter("fresh")]
    );
    expect(keysOf(deck)).toEqual(["starter:fresh"]);
  });

  it("puts starters the club likes first, and doesn't sink disliked ones", () => {
    const deck = themeDeck(
      [
        theme("s1", { starterKey: "liked", upvoteCount: 2, voteCount: 2 }),
        theme("s2", { starterKey: "disliked", voteCount: 3 }),
      ],
      [starter("disliked"), starter("fresh"), starter("liked")]
    );
    expect(keysOf(deck)).toEqual([
      "starter:liked",
      "starter:disliked",
      "starter:fresh",
    ]);
  });

  it("treats a starter a member suggested as theirs, once", () => {
    const deck = themeDeck(
      [theme("t", { starterKey: "gothic", isStarter: false })],
      [starter("gothic")]
    );
    expect(keysOf(deck)).toEqual(["t"]);
  });

  it("doesn't offer a starter the club has by a similar name or alias", () => {
    const deck = themeDeck(
      [
        theme("a", { name: "memoirs", timesUsed: 1 }),
        theme("b", { name: "Translated Literature", userVote: "interested" }),
      ],
      [
        starter("memoirs", { name: "Memoir" }),
        starter("translation", {
          name: "In translation",
          aliases: ["Translated literature"],
        }),
      ]
    );
    expect(deck).toEqual([]);
  });
});

describe("a sitting with the deck", () => {
  const card = (id: string): ThemeCard => ({
    theme: id.startsWith("s:") ? { starterKey: id } : { themeId: id },
    name: id,
    pitch: null,
    submittedBy: null,
  });
  const names = (cards: readonly { name: string }[]) =>
    cards.map((c) => c.name);
  const start = startDeck([card("a"), card("b"), card("c")]);

  it("removes an answered card and sends a skipped one to the back", () => {
    const answered = actOnTopCard(start, "interested");
    expect(names(answered.queue)).toEqual(["b", "c"]);
    expect(names(actOnTopCard(answered, "skip").queue)).toEqual(["c", "b"]);
  });

  it("undoes answers and skips, latest first", () => {
    let state = actOnTopCard(start, "not_interested");
    state = actOnTopCard(state, "skip");
    state = undoLastAction(state);
    expect(names(state.queue)).toEqual(["b", "c"]);
    state = undoLastAction(state);
    expect(names(state.queue)).toEqual(["a", "b", "c"]);
    expect(state.history).toEqual([]);
    expect(undoLastAction(state)).toBe(state);
  });

  it("does nothing on an empty deck", () => {
    const empty = startDeck([]);
    expect(actOnTopCard(empty, "interested")).toBe(empty);
  });

  it("returns a card whose answer wasn't saved, once", () => {
    const state = actOnTopCard(actOnTopCard(start, "interested"), "interested");
    const returned = returnCard(state, card("a"));
    expect(names(returned.queue)).toEqual(["a", "c"]);
    expect(names(returned.history.map((h) => h.card))).toEqual(["b"]);
    // It was refused because the theme is gone, so it doesn't come back again.
    expect(names(syncDeck(returned, [card("c")]).queue)).toEqual(["c"]);
  });

  it("adds new suggestions before starters, never on top or twice", () => {
    const state = actOnTopCard(
      startDeck([card("a"), card("s:1"), card("s:2")]),
      "interested"
    );
    // Read before the answer landed, so it still offers "a".
    const synced = syncDeck(state, ["a", "new", "s:1", "s:2", "s:3"].map(card));
    expect(names(synced.queue)).toEqual(["s:1", "new", "s:2", "s:3"]);
  });

  it("drops a card answered elsewhere or deleted, but not from the top", () => {
    expect(names(syncDeck(start, [card("b")]).queue)).toEqual(["a", "b"]);
    const skipped = actOnTopCard(start, "skip");
    const synced = syncDeck(skipped, [card("b"), card("c")]);
    expect(names(synced.queue)).toEqual(["b", "c"]);
    expect(synced.history).toEqual([]);
  });

  it("drops the top card if the member answered it in the club's list", () => {
    const synced = syncDeck(start, [card("b"), card("c")], ["a"]);
    expect(names(synced.queue)).toEqual(["b", "c"]);
  });

  it("drops a deleted top card once the server refuses its answer", () => {
    const kept = syncDeck(start, [card("b")]);
    const refused = returnCard(actOnTopCard(kept, "interested"), card("a"));
    expect(names(syncDeck(refused, [card("b")]).queue)).toEqual(["b"]);
    // Still offered: only the connection failed, so it's safe on top again.
    const retried = syncDeck(refused, [card("a"), card("b")]);
    expect(names(syncDeck(retried, [card("b")]).queue)).toEqual(["a", "b"]);
  });

  it("shows a card's latest name and pitch, in the same place", () => {
    const edited = { ...card("b"), name: "B, reworded", pitch: "Try it" };
    const synced = syncDeck(start, [card("c"), edited, card("a")]);
    expect(names(synced.queue)).toEqual(["a", "B, reworded", "c"]);
    expect(synced.queue[1].pitch).toBe("Try it");
  });

  it("knows which themes the member answered", () => {
    expect(
      answeredThemes([
        { name: "yes", userVote: "interested" },
        { name: "no", userVote: "not_interested" },
        { name: "waiting", userVote: null },
      ])
    ).toEqual(["yes", "no"]);
  });

  it("deals a card again once its confirmed answer is taken back", () => {
    const answered = actOnTopCard(start, "interested");
    const confirmed = syncDeck(answered, [card("b"), card("c")]);
    expect(confirmed.history).toHaveLength(1);
    const reopened = syncDeck(confirmed, [card("a"), card("b"), card("c")]);
    expect(names(reopened.queue)).toEqual(["b", "c", "a"]);
    expect(reopened.history).toEqual([]);
  });

  it("keeps an undone card until the server offers it again", () => {
    const undone = undoLastAction(actOnTopCard(start, "interested"));
    // Read after the answer but before the undo.
    const early = syncDeck(undone, [card("b"), card("c")]);
    expect(names(early.queue)).toEqual(["a", "b", "c"]);
    const caughtUp = syncDeck(early, [card("a"), card("b"), card("c")]);
    expect(caughtUp.returned).toEqual([]);
  });

  it("counts only the club's suggestions as waiting", () => {
    expect(themesWaiting([card("a"), card("s:1")])).toBe("1 theme to answer");
    expect(themesWaiting([card("s:1")])).toBeNull();
  });
});

describe("swipeVote", () => {
  it("takes a long drag or a quick flick, by direction", () => {
    expect(swipeVote(120, 0)).toBe("interested");
    expect(swipeVote(-120, 0)).toBe("not_interested");
    expect(swipeVote(40, 900)).toBe("interested");
    expect(swipeVote(-40, -900)).toBe("not_interested");
  });

  it("springs back from a short drag, a jitter, or a drag flung back", () => {
    expect(swipeVote(60, 100)).toBeNull();
    expect(swipeVote(5, 2000)).toBeNull();
    expect(swipeVote(150, -900)).toBeNull();
    expect(swipeVote(0, 0)).toBeNull();
  });
});
