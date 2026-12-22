import { year } from "@readers-choice/contract/schemas";

/** The year in a page's `?year=`, or undefined if it's missing or isn't one. */
export function parseYear(param: string | undefined): number | undefined {
  return year.safeParse(Number(param)).data;
}
