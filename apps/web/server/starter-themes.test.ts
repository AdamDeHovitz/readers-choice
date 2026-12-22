import { describe, expect, it } from "vitest";
import { areThemesFuzzyMatch } from "@readers-choice/core/fuzzy-match";
import { starterThemes } from "./starter-themes";

describe("starterThemes", () => {
  it("has unique keys", () => {
    const keys = starterThemes.map((starter) => starter.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("never offers the same theme under two names", () => {
    const names = starterThemes.flatMap((starter) =>
      [starter.name, ...starter.aliases].map((name) => ({
        key: starter.key,
        name,
      }))
    );
    const clashes = names.flatMap((a, i) =>
      names
        .slice(i + 1)
        .filter((b) => a.key !== b.key && areThemesFuzzyMatch(a.name, b.name))
        .map((b) => `${a.name} / ${b.name}`)
    );
    expect(clashes).toEqual([]);
  });
});
