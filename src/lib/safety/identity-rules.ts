/** How many identity checks a person may start. In a file of its own so that sentences can name it without reading the database. */
export const IDENTITY_TRIES = 3;

const HOUR = 3_600_000;

/**
 * Whether a person born on this day is 18 at this moment, wherever on Earth they are. True only once their 18th
 * birthday has begun everywhere (the last place is 12 hours behind UTC); false only while it has begun nowhere
 * (the first place is 14 hours ahead of UTC); null in the hours between, when it depends on where the person is:
 * not decided, and the check is read again later.
 */
export function adultAt(born: { year: number; month: number; day: number }, now: number): boolean | null {
  const eighteenth = Date.UTC(born.year + 18, born.month - 1, born.day);
  if (now >= eighteenth + 12 * HOUR) return true;
  if (now < eighteenth - 14 * HOUR) return false;
  return null;
}

/**
 * Where a host stands with the check, for the screens that grey out what she cannot use yet
 * (plans/82-id-check-before-the-first-call.md). The rule itself is "passed", asked on the server by every step
 * that fixes a call or takes money for her: accepting, "available now", a membership, a kept or proposed time.
 */
export type HostIdStand = "passed" | "pending" | "no_tries" | "to_do";
export function hostIdStand(state: { passed: boolean; pending: boolean; triesLeft: number }): HostIdStand {
  return state.passed ? "passed" : state.pending ? "pending" : state.triesLeft === 0 ? "no_tries" : "to_do";
}
