/**
 * Each person's own rhythm (plans/158-check-in.md, "The rhythm rule"): after how many days without a call a past
 * customer of a host counts as "hasn't called lately". Plain rules with no database, tested on their own.
 *
 * What goes in: the days of his calls with her that happened, each as a plain day in her time zone
 * ("2026-12-01"). A gap is the number of calendar days from one call to the next; gaps of 0 or 1 day are left out
 * (calls on three days running are one call day). "Call days" are the kept gaps plus one.
 *
 * - With fewer than four call days: 45 days (the founder), or one and a half times his longest gap when that is
 *   longer (two calls 60 days apart: 90 days).
 * - With four or more: of his last five gaps, the latest of twice the middle gap, one and a half times the longest
 *   gap, and 21 days.
 * - Never more than 180 days. A whole number of days, rounded up.
 *
 * He is overdue when MORE days than that have passed since his last call: with 45 he is first overdue on day 46.
 *
 * Every number stands here and nowhere else. They are judgement (the plan says what they rest on) and are meant to
 * be tuned once there are real calls.
 */
export const RHYTHM = {
  /** With too little to go on. */
  fallbackDays: 45,
  /** From this many call days his own rhythm is used. */
  callDaysForRhythm: 4,
  /** How many of his most recent gaps are looked at. */
  gapsLooked: 5,
  /** Times his usual (middle) gap. */
  timesUsual: 2,
  /** Times his longest gap. */
  timesLongest: 1.5,
  /** Never sooner than this. */
  leastDays: 21,
  /** Never later than this. */
  mostDays: 180,
  /** A gap of this many days or fewer is not a gap: the calls are one call day. */
  sameCallDays: 1,
} as const;

const DAY_MS = 86_400_000;

/** The calendar days from one plain day to another ("2026-12-01" to "2026-12-08": 7). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** The gaps between his call days, the oldest first. The days may come in any order, and twice. */
export function gapsOf(days: string[]): number[] {
  const sorted = [...days].sort();
  const gaps: number[] = [];
  for (let at = 1; at < sorted.length; at++) {
    const gap = daysBetween(sorted[at - 1], sorted[at]);
    if (gap > RHYTHM.sameCallDays) gaps.push(gap);
  }
  return gaps;
}

const middle = (numbers: number[]): number => {
  const sorted = [...numbers].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

/** After how many days without a call someone with these gaps is overdue. */
export function limitDays(gaps: number[]): number {
  if (gaps.length + 1 < RHYTHM.callDaysForRhythm) {
    const longest = gaps.length > 0 ? Math.max(...gaps) : 0;
    return Math.min(RHYTHM.mostDays, Math.ceil(Math.max(RHYTHM.fallbackDays, RHYTHM.timesLongest * longest)));
  }
  const recent = gaps.slice(-RHYTHM.gapsLooked);
  return Math.min(RHYTHM.mostDays, Math.ceil(Math.max(RHYTHM.leastDays, RHYTHM.timesUsual * middle(recent), RHYTHM.timesLongest * Math.max(...recent))));
}

/**
 * Where someone stands on a day: the day of his last call, how many days have passed since, his limit, and whether
 * he is overdue. Null for someone with no call at all.
 */
export function rhythmOf(days: string[], today: string): { lastDay: string; since: number; limit: number; overdue: boolean } | null {
  if (days.length === 0) return null;
  const lastDay = [...days].sort()[days.length - 1];
  const since = daysBetween(lastDay, today);
  const limit = limitDays(gapsOf(days));
  return { lastDay, since, limit, overdue: since > limit };
}
