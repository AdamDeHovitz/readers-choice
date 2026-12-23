import type { z } from "zod";

/** The year in a page's `?year=`, or undefined if it's missing or not allowed. */
export function parseYear(
  param: string | undefined,
  allowed: z.ZodType<number>
): number | undefined {
  return allowed.safeParse(Number(param)).data;
}
