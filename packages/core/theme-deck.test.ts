import { describe, expect, it } from "vitest";
import {
  actOnTopCard,
  addNewCards,
  cardKey,
  deckProgress,
  returnCard,
  startDeck,
  swipeVote,
  themeDeck,
  themesWaiting,
  undoLastAction,
  type ThemeCard,
} from "./theme-deck";

const theme = (id: string, over = {}) => ({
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
    expect(state).toEqual(start);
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
  });

  it("adds new suggestions before starters, never on top or twice", () => {
    const state = actOnTopCard(
      startDeck([card("a"), card("s:1"), card("s:2")]),
      "interested"
    );
    const added = addNewCards(state, [
      card("a"),
      card("new"),
      card("s:1"),
      card("s:3"),
    ]);
    expect(names(added.queue)).toEqual(["s:1", "new", "s:2", "s:3"]);
    expect(addNewCards(state, [card("s:2")])).toBe(state);
  });

  it("counts the club's suggestions down, then the ideas", () => {
    expect(deckProgress(startDeck([card("a"), card("s:1")]))).toBe(
      "1 from your club"
    );
    expect(deckProgress(startDeck([card("s:1")]))).toBe("1 more idea");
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
