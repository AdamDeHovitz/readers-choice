import { z } from "zod";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { rowId, year } from "./schemas";

const awardEntry = z.object({
  /** 1 for the winners; ties share a place (1, 1, 3). */
  place: z.number().int(),
  name: z.string(),
  stat: z.string(),
  detail: z.string().nullable(),
  coverUrl: z.string().nullable(),
  /** The book an award for books went to, to open its history. */
  bookId: z.string().nullable(),
});
export type YearReviewEntry = z.output<typeof awardEntry>;

/** One award, computed live, with the admins' choices applied. */
const yearReviewAward = z.object({
  key: z.string(),
  /** The admins' title if they set one, else the default. */
  title: z.string(),
  defaultTitle: z.string(),
  /** How it's worked out. */
  description: z.string(),
  kind: z.enum(["club", "book", "member"]),
  /**
   * What publishing it shows members that the site otherwise keeps
   * private: who nominated what, or how people voted.
   */
  reveals: z.enum(["nominations", "ballots"]).nullable(),
  /**
   * "podium": show 1st, 2nd and 3rd. "winner": feature the winners and
   * mention runners-up in passing.
   */
  display: z.enum(["podium", "winner"]),
  /** An admin's comment, shown with the award. */
  note: z.string().nullable(),
  hidden: z.boolean(),
  outcome: z.discriminatedUnion("status", [
    z.object({
      status: z.literal("ready"),
      winners: z.array(awardEntry),
      runnersUp: z.array(awardEntry),
    }),
    z.object({ status: z.literal("not_enough_data"), reason: z.string() }),
  ]),
});
export type YearReviewAward = z.output<typeof yearReviewAward>;

/**
 * A club's year in review. Admins get every award (hidden ones and ones
 * without enough data included) whether or not it's published; members get
 * the visible, ready awards once an admin publishes it, and none before.
 */
export const getYearReview = defineContract({
  name: "yearReview.get",
  kind: "query",
  description:
    "Get a club's year-in-review awards for a calendar year (UTC), open only in November and December, such as most nominations or the closest vote, computed from the club's meetings, votes and rankings. Members see it once an admin publishes it; admins also see the draft, including hidden awards.",
  input: z.object({ bookClubId: rowId, year }),
  output: z.object({
    year,
    /** Years the club picked books in, most recent first. */
    years: z.array(year),
    /** Whether the viewer may hide, edit and publish awards. */
    canEdit: z.boolean(),
    publishedAt: z.string().nullable(),
    /**
     * Whether to offer the viewer to publish it: an admin, once the club has
     * picked a book that year. A published one can always be taken back.
     */
    canPublish: z.boolean(),
    awards: z.array(yearReviewAward),
  }),
  cacheKey: ({ bookClubId, year }) => keys.clubYearReview(bookClubId, year),
});

/**
 * Hide or show an award, or change its title and note. Admins only. Fields
 * left out keep their current value, so two admins editing different
 * fields of one award don't undo each other.
 */
export const updateYearReviewAward = defineContract({
  name: "yearReview.updateAward",
  kind: "mutation",
  description:
    "Hide or show one year-in-review award, or set its title or note (empty resets to the default; a field left out is unchanged). Club admins only.",
  input: z.object({
    bookClubId: rowId,
    year,
    awardKey: z.string().min(1).max(64),
    hidden: z.boolean().optional(),
    title: z
      .string()
      .trim()
      .max(60, "Titles can be at most 60 characters")
      .nullable()
      .optional(),
    note: z
      .string()
      .trim()
      .max(280, "Notes can be at most 280 characters")
      .nullable()
      .optional(),
  }),
  output: z.void(),
});

/** Show the year in review to members, or take it back to a draft. */
export const setYearReviewPublished = defineContract({
  name: "yearReview.setPublished",
  kind: "mutation",
  description:
    "Publish a club's year in review so every member can see it, or unpublish it back to an admin-only draft. Club admins only.",
  input: z.object({ bookClubId: rowId, year, published: z.boolean() }),
  output: z.void(),
});
