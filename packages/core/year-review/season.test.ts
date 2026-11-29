import { describe, expect, it } from "vitest";
import { isYearReviewSeason, yearReviewBlocker } from "./season";

const at = (iso: string) => new Date(iso);

describe("isYearReviewSeason", () => {
  it("is open in November and December (UTC) only", () => {
    expect(isYearReviewSeason(at("2027-01-05T12:00:00Z"))).toBe(false);
    expect(isYearReviewSeason(at("2027-10-31T23:59:59Z"))).toBe(false);
    expect(isYearReviewSeason(at("2027-11-01T00:00:00Z"))).toBe(true);
    expect(isYearReviewSeason(at("2027-12-31T23:59:59Z"))).toBe(true);
  });
});

describe("yearReviewBlocker", () => {
  it("refuses every year outside the season", () => {
    expect(yearReviewBlocker(2026, at("2027-01-05T12:00:00Z"))).toBe(
      "The year in review opens in November."
    );
  });

  it("allows this year and past years in season, never a future year", () => {
    const december = at("2026-12-10T12:00:00Z");
    expect(yearReviewBlocker(2026, december)).toBeNull();
    expect(yearReviewBlocker(2025, december)).toBeNull();
    expect(yearReviewBlocker(2027, december)).toBe(
      "The 2027 year in review isn't open yet."
    );
  });
});
