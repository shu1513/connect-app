/** How many identity checks a person may start. In a file of its own so that sentences can name it without reading the database. */
export const IDENTITY_TRIES = 3;

const HOUR = 3_600_000;

/**
 * The status of a passed check that staff set aside because someone else did it (plans/62-stand-in-hosts.md,
 * decision 22). Such a check no longer counts as passed or as a used try, and is never read from Stripe again,
 * so the old result cannot come back and the person customers see can take the check herself.
 */
export const SET_ASIDE = "set_aside";
/**
 * Two final answers for a check that Stripe passed for an adult (plans/86-one-id-one-account.md). SAME_ID: the ID
 * is linked to another account; the check counts as a used try, is never read from Stripe again, and passes later
 * by itself when the ID has become free. UNREADABLE: the ID's number could not be read (the document has none, or
 * Stripe's 48 hours for reading it are over); it does not count as a try.
 */
export const SAME_ID = "same_id";
export const UNREADABLE = "unreadable";
/**
 * The first version of the Identity Check Notice that says Stripe also tells Connect the ID's number. A check
 * started under it, or a later one, gets a mark; one started under an older notice is finished the old way
 * (plans/86, decision 15). Versions are days written as "2026-12-05", so they compare as text.
 */
export const ID_MARK_NOTICE = "2026-12-05";
export const wantsMark = (noticeVersion: string | null): boolean => noticeVersion !== null && noticeVersion >= ID_MARK_NOTICE;

/** Stripe lets a restricted key read a check's sensitive results for 48 hours after the check was processed. */
export const SENSITIVE_HOURS = 48;
/** Whether a check processed at this moment is past that time (with five minutes' room for the two clocks). */
export const tooLateToRead = (processedAt: Date | null, now: number): boolean => processedAt !== null && now - processedAt.getTime() >= SENSITIVE_HOURS * HOUR - 5 * 60_000;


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
