import { describe, expect, it } from "vitest";
import { dragOver, drop, RANKED_ZONE_ID } from "./use-ranked-ballot";

describe("dragOver", () => {
  it("puts an unranked book where it's held", () => {
    expect(dragOver(["a", "b"], "x", "b")).toEqual(["a", "x", "b"]);
  });

  it("puts it last over the empty part of the list", () => {
    expect(dragOver(["a"], "x", RANKED_ZONE_ID)).toEqual(["a", "x"]);
  });

  it("takes a ranked book out over an unranked one", () => {
    expect(dragOver(["a", "b"], "a", "x")).toEqual(["b"]);
  });

  it("leaves the list alone while a book stays on its own side", () => {
    const ranking = ["a", "b"];
    expect(dragOver(ranking, "a", "b")).toBe(ranking);
    expect(dragOver(ranking, "a", RANKED_ZONE_ID)).toBe(ranking);
    expect(dragOver(ranking, "x", "y")).toBe(ranking);
  });
});

describe("drop", () => {
  it("reorders within the list", () => {
    expect(drop(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
  });

  it("keeps the order for a book dropped on itself or outside", () => {
    expect(drop(["a", "b"], "a", "a")).toEqual(["a", "b"]);
    expect(drop(["b"], "a", "x")).toEqual(["b"]);
    expect(drop(["a", "b"], "a", RANKED_ZONE_ID)).toEqual(["a", "b"]);
  });
});
