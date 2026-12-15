import { describe, expect, it } from "vitest";
import {
  defaultYearReviewYear,
  isYearReviewSeason,
  yearReviewBlocker,
} from "./season";

const at = (iso: string) => new Date(iso);
const january = at("2027-01-05T12:00:00Z");
const december = at("2026-12-10T12:00:00Z");

describe("isYearReviewSeason", () => {
  it("is November and December (UTC) only", () => {
    expect(isYearReviewSeason(january)).toBe(false);
    expect(isYearReviewSeason(at("2027-10-31T23:59:59Z"))).toBe(false);
    expect(isYearReviewSeason(at("2027-11-01T00:00:00Z"))).toBe(true);
    expect(isYearReviewSeason(at("2027-12-31T23:59:59Z"))).toBe(true);
  });
});

describe("yearReviewBlocker", () => {
  it("keeps past years open all year", () => {
    expect(yearReviewBlocker(2026, january)).toBeNull();
    expect(yearReviewBlocker(2024, january)).toBeNull();
    expect(yearReviewBlocker(2025, december)).toBeNull();
  });

  it("opens the current year only in November and December", () => {
    expect(yearReviewBlocker(2027, january)).toBe(
      "The 2027 year in review opens in November."
    );
    expect(yearReviewBlocker(2026, december)).toBeNull();
  });

  it("never opens a future year", () => {
    expect(yearReviewBlocker(2027, december)).toBe(
      "The 2027 year in review isn't open yet."
    );
  });
});

describe("defaultYearReviewYear", () => {
  it("is this year in season, else last year", () => {
    expect(defaultYearReviewYear(december)).toBe(2026);
    expect(defaultYearReviewYear(january)).toBe(2026);
  });
});
