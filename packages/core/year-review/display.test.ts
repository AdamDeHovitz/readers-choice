import { describe, expect, it } from "vitest";
import { arrangeAwards, nextPlace } from "./display";

const entry = (place: number, name = "") => ({
  place,
  name,
  stat: "",
  detail: null,
  coverUrl: null,
  bookId: null,
});
const ready = { status: "ready" as const, winners: [entry(1)], runnersUp: [] };
const waiting = { status: "not_enough_data" as const, reason: "Too few" };

describe("arrangeAwards", () => {
  it("leads with the club's numbers, then members, books, and what's waiting", () => {
    const { numbers, sections } = arrangeAwards([
      { key: "book", kind: "book", outcome: ready },
      { key: "later", kind: "member", outcome: waiting },
      { key: "numbers", kind: "club", outcome: waiting },
      { key: "member", kind: "member", outcome: ready },
    ]);
    expect(numbers?.key).toBe("numbers");
    expect(sections.map((s) => [s.title, s.awards.map((a) => a.key)])).toEqual([
      ["Members", ["member"]],
      ["Books", ["book"]],
      ["Waiting for more data", ["later"]],
    ]);
  });

  it("leaves out empty sections", () => {
    expect(arrangeAwards([]).sections).toEqual([]);
  });
});

it("mentions only the next place, all of it if tied", () => {
  const names = (places: ReturnType<typeof entry>[]) =>
    nextPlace(places).map((e) => e.name);
  expect(names([entry(2, "a"), entry(2, "b"), entry(4, "c")])).toEqual([
    "a",
    "b",
  ]);
  expect(names([])).toEqual([]);
});
