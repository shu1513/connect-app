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
 * A final answer for a check that Stripe would not run because of the person's age
 * (plans/200-confirm-id-where-you-book.md, rule 4). Stripe checks nobody under the age of majority where they
 * live, which is 19 or 21 in some places: so this is NOT "under 18", and pauses nobody by itself. The check is
 * never read from Stripe again, and while a person has one and has not passed, they have no tries left.
 */
export const AGE_REFUSED = "age_refused";
/** Stripe's own word for it, on a check's last error. */
export const AGE_CODE = "under_supported_age";

/**
 * What a look at Stripe says about a check that has NOT passed, and what is written down for it (plans/200, rules
 * 1, 2 and 4). `seen`: Stripe's state of the check, the code of its last error, and whether Stripe made a report
 * for it, which is what Stripe bills. `was`: what is written down now.
 *
 *   - "age": Stripe would not check this person because of their age. Looked for FIRST: Stripe may say so without
 *     making a report, and that must not become a check the person can start again without end.
 *   - "failed": Stripe ran the check and it did not go through. A used try. Also for a check that was cancelled
 *     after Stripe had run it: a check Stripe ran is never wiped out.
 *   - "canceled": cancelled before Stripe ran it. Not a try.
 *   - "processing": Stripe has everything and is checking.
 *   - "started": not sent in. Also for "I do not agree" on Stripe's first page, which is an error with no report:
 *     it cost nothing, so it costs the person no try. With no error at all the answer may be an older one that
 *     arrives late, so it never writes over "processing" or "failed".
 */
export type NotPassed = "age" | "failed" | "canceled" | "processing" | "started";
export function notPassedAs(seen: { status: string; errorCode: string | null; ran: boolean }, was: string): NotPassed {
  if (seen.errorCode === AGE_CODE) return "age";
  if (seen.status === "canceled") return seen.ran && seen.errorCode !== null ? "failed" : "canceled";
  if (seen.status === "processing") return "processing";
  if (seen.errorCode !== null) return seen.ran ? "failed" : "started";
  return was === "processing" || was === "failed" ? was : "started";
}

/**
 * Why a check did not go through, where the person can do something about it (plans/200, rule 3): the ID has
 * expired, the selfie did not match the photo on it, or this kind of ID is not taken. Null for everything else,
 * among it what would only help a cheat (a tampered picture) and Stripe's two "could not be verified".
 * Read from Stripe when the page is shown, and kept nowhere.
 */
export type NoReason = "expired" | "selfie" | "kind";
export function noReason(errorCode: string | null): NoReason | null {
  if (errorCode === "document_expired") return "expired";
  if (errorCode === "selfie_face_mismatch") return "selfie";
  return errorCode === "document_type_not_supported" || errorCode === "country_not_supported" || errorCode === "selfie_document_missing_photo" ? "kind" : null;
}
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
/**
 * What the box shows where a customer must confirm their ID before asking for a call (plans/200, rule 5):
 *   - "start": the two sentences and the button that opens Stripe's check at once;
 *   - "checking": Stripe is looking at their check. The two lines of the waiting screen, and no button;
 *   - "see": there is something to read first on the page "Verify who I am" (why the last check did not go
 *     through, how many tries are left, or that none is): the button is a link to that page.
 */
export type IdBoxStand = "start" | "checking" | "see";
export function idBoxStand(state: { checking: boolean; triesLeft: number; ageRefused: boolean; failedId: string | null; refused: unknown }): IdBoxStand {
  if (state.checking) return "checking";
  return state.triesLeft > 0 && !state.ageRefused && state.failedId === null && state.refused === null ? "start" : "see";
}

/**
 * Where a person goes once Stripe has been asked how their check stands (plans/200, rule 6): coming back from
 * Stripe's pages, and from the waiting screen each time it looks.
 *   - "back_confirmed": passed, and there is a page they came from: that page, which says "Your identity is confirmed.";
 *   - "wait": Stripe is still looking: the waiting screen;
 *   - "back": the check was opened and not sent in: the page they came from, where the box stands as before;
 *   - "id_page": everything else, which the page "Verify who I am" says: passed with no page to go back to, a
 *     "no" with its reason, no tries left, an ID that is refused.
 * (An account that was paused goes to the page that says why; the caller looks at that first.)
 */
export type AfterCheck = "back_confirmed" | "wait" | "back" | "id_page";
export function afterCheck(state: { passed: boolean; checking: boolean; triesLeft: number; ageRefused: boolean; failedId: string | null; refused: unknown }, hasNext: boolean): AfterCheck {
  if (state.passed) return hasNext ? "back_confirmed" : "id_page";
  if (state.checking) return "wait";
  return hasNext && idBoxStand(state) === "start" ? "back" : "id_page";
}

/** The mark in a page's address that says "you have just come back from the check" (rule 6). It shows nothing by itself: the page also looks whether the person reading has passed. */
export const CONFIRMED_MARK = "confirmed";
/** `path` (a page of ours, perhaps with a place on it after "#") with that mark, once: a mark it already carries is not written a second time (the page reads one value). */
export function withConfirmedMark(path: string): string {
  const [before, place] = path.split("#", 2);
  const [page, query = ""] = before.split("?", 2);
  const kept = query.split("&").filter((part) => part !== "" && part.split("=", 1)[0] !== CONFIRMED_MARK);
  return `${page}?${[...kept, `${CONFIRMED_MARK}=1`].join("&")}${place === undefined ? "" : `#${place}`}`;
}

export type HostIdStand = "passed" | "pending" | "age_refused" | "no_tries" | "to_do";
/**
 * "pending": Stripe has her check and is looking at it (`checking`). A check she opened and did not send in is
 * "to_do" again (plans/200, rule 1). A running check comes before "no tries": her third may be the one that passes.
 * "age_refused": Stripe will not check her because of her age (rule 4).
 */
export function hostIdStand(state: { passed: boolean; checking: boolean; triesLeft: number; ageRefused: boolean }): HostIdStand {
  return state.passed ? "passed" : state.checking ? "pending" : state.ageRefused ? "age_refused" : state.triesLeft === 0 ? "no_tries" : "to_do";
}
