import { describe, expect, it } from "vitest";
import type {
  YearReviewAward,
  YearReviewEntry,
} from "@readers-choice/contract/year-review";
import { presentationSteps } from "./steps";

const entry = (place: number, name: string): YearReviewEntry => ({
  place,
  name,
  stat: "",
  detail: null,
  coverUrl: null,
  bookId: null,
});

const award = (
  key: string,
  kind: YearReviewAward["kind"],
  over: Partial<YearReviewAward> = {}
): YearReviewAward => ({
  key,
  title: key,
  defaultTitle: key,
  description: "",
  kind,
  reveals: null,
  display: "podium",
  note: null,
  hidden: false,
  outcome: { status: "ready", winners: [entry(1, "A")], runnersUp: [] },
  ...over,
});

/** Each step as a short string, to compare the whole sequence. */
const outline = (awards: YearReviewAward[]) =>
  presentationSteps(2026, awards).map((step) => {
    switch (step.kind) {
      case "numbers":
        return `numbers ${step.shown}`;
      case "section":
        return `section ${step.title}`;
      case "award":
        return `${step.award.key} ${step.revealed}/${step.places.length}`;
      default:
        return step.kind;
    }
  });

describe("presentationSteps", () => {
  it("shows the numbers one stat at a time, then members, then books", () => {
    expect(
      outline([
        award("numbers", "club", {
          outcome: {
            status: "ready",
            winners: [entry(1, "12"), entry(1, "40")],
            runnersUp: [],
          },
        }),
        award("best-book", "book"),
        award("top-voter", "member"),
      ])
    ).toEqual([
      "title",
      "numbers 1",
      "numbers 2",
      "section Members",
      "top-voter 0/1",
      "top-voter 1/1",
      "section Books",
      "best-book 0/1",
      "best-book 1/1",
      "end",
    ]);
  });

  it("leaves out hidden awards and ones without enough data", () => {
    expect(
      outline([
        award("numbers", "club", { hidden: true }),
        award("hidden", "member", { hidden: true }),
        award("waiting", "book", {
          outcome: { status: "not_enough_data", reason: "" },
        }),
      ])
    ).toEqual(["title", "end"]);
  });

  it("reveals a podium from the lowest place, ties together", () => {
    const [, , ...podium] = presentationSteps(2026, [
      award("podium", "book", {
        outcome: {
          status: "ready",
          winners: [entry(1, "Gold")],
          runnersUp: [
            entry(2, "Silver"),
            entry(2, "Also silver"),
            entry(4, "Fourth"),
          ],
        },
      }),
    ]);
    const step = podium[0];
    expect(step?.kind === "award" && step.places).toEqual([
      [entry(4, "Fourth")],
      [entry(2, "Silver"), entry(2, "Also silver")],
      [entry(1, "Gold")],
    ]);
    expect(podium.map((s) => s.kind === "award" && s.revealed)).toEqual([
      0,
      1,
      2,
      3,
      false,
    ]);
    // One slide, so the title stays put as the places come in.
    expect(new Set(podium.slice(0, 4).map((s) => s.slide)).size).toBe(1);
  });

  it("reveals a winner award's winners in one go", () => {
    const steps = presentationSteps(2026, [
      award("winner", "member", {
        display: "winner",
        outcome: {
          status: "ready",
          winners: [entry(1, "A"), entry(1, "B")],
          runnersUp: [entry(3, "C")],
        },
      }),
    ]).filter((s) => s.kind === "award");
    expect(steps.map((s) => s.kind === "award" && s.revealed)).toEqual([0, 1]);
    expect(steps[0]?.kind === "award" && steps[0].places).toEqual([
      [entry(1, "A"), entry(1, "B")],
    ]);
  });
});
