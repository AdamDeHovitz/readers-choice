/**
 * How alike two sets of ballots are. Each ballot is a score per option (see
 * Ballot.scores), so approval and ranked ballots compare on one scale.
 */

import type { Ballot, MeetingStats } from "./stats";

/** Pearson correlation, or null when either side doesn't vary. */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3 || ys.length !== n) return null;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

/**
 * How closely each voter's ballot matched everyone else's in one meeting:
 * the correlation between their scores and the other voters' average.
 * Options the voter nominated are left out, since nearly everyone backs
 * their own pick.
 */
export function agreementWithGroup(m: MeetingStats): Map<string, number> {
  const result = new Map<string, number>();
  if (m.ballots.length < 3) return result;
  for (const ballot of m.ballots) {
    const others = m.ballots.filter((b) => b !== ballot);
    const optionIds = m.options
      .filter((o) => o.addedBy !== ballot.userId)
      .map((o) => o.optionId);
    const mine = optionIds.map((id) => ballot.scores.get(id) ?? 0);
    const group = optionIds.map(
      (id) =>
        others.reduce((s, b) => s + (b.scores.get(id) ?? 0), 0) / others.length
    );
    const r = pearson(mine, group);
    if (r !== null) result.set(ballot.userId, r);
  }
  return result;
}

/** Correlation between two voters' ballots, leaving out both their nominations. */
export function agreementBetween(
  m: MeetingStats,
  a: Ballot,
  b: Ballot
): number | null {
  const optionIds = m.options
    .filter((o) => o.addedBy !== a.userId && o.addedBy !== b.userId)
    .map((o) => o.optionId);
  return pearson(
    optionIds.map((id) => a.scores.get(id) ?? 0),
    optionIds.map((id) => b.scores.get(id) ?? 0)
  );
}
