/**
 * The plain logic of the app's screen "Delete your account"
 * (plans/45-phone-apps/19-deleting-your-account.md): checking the server's answers before the
 * screen reads them, and carrying one sentence over to the first screens. No phone in it, so it
 * can be tested on its own.
 *
 * No rule about deleting is here: not what happens to a call, a membership or money, and not who
 * may delete. The app shows the server's sentences as they come and sends the tick, the password
 * and (where asked for) the code.
 */
import type { AppDeleteAccount, AppDeleteDone, AppPart, AppStart } from "../../../src/lib/app-door/types";

/**
 * Whether "Delete my account" is in the app right now: only when the opening answer says so in so
 * many words. A server that does not send the switch yet has no addresses for deleting either, so
 * a missing switch counts as off: the app opens as always, and shows no button.
 */
export function deletionOn(start: AppStart | null): boolean {
  return (start?.switches as { accountDeletion?: unknown } | undefined)?.accountDeletion === true;
}

/**
 * The name of the button that leads to the screen, on the Account screen and on the "18 and terms"
 * step: the server's words, sent with the opening answer. Null (no button) while deleting is off,
 * and for a server that sends no name.
 */
export function deleteLink(start: AppStart | null): string | null {
  const label = (start as { deleteAccountLabel?: unknown } | null)?.deleteAccountLabel;
  return deletionOn(start) && typeof label === "string" && label !== "" ? label : null;
}

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isWords = (value: unknown): value is string => typeof value === "string" && value !== "";
const isWordsOrNull = (value: unknown): value is string | null => value === null || isWords(value);
const isSentences = (value: unknown): value is string[] => Array.isArray(value) && value.every(isWords);
// (A part is drawn by what it carries: stressed words where it has "bold", else a moment.)
const isPart = (value: unknown): value is AppPart => typeof value === "string" || (isThing(value) && ("bold" in value ? typeof value.bold === "string" : typeof value.time === "string" && !Number.isNaN(Date.parse(value.time))));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.length > 0 && value.every(isPart);

/**
 * Whether the server's answer for the screen is whole. Anything else is treated as not reached:
 * nobody presses "delete" under half of what it does. The form is only drawn with everything it
 * needs: the tick's words, the password's label, the button, and what to say when no answer comes.
 */
export function isDeleteAccount(value: unknown): value is AppDeleteAccount {
  if (!isThing(value) || !isWords(value.title) || !isWords(value.lead)) return false;
  if (!Array.isArray(value.now) || value.now.length === 0 || !value.now.every(isSentence)) return false;
  // A line about the 14 days leads to a membership only with both its number and the words of the way there.
  if (!Array.isArray(value.fourteen) || !value.fourteen.every((one) => isThing(one) && isSentence(one.words) && isWords(one.then) && isWordsOrNull(one.membershipId) && isWordsOrNull(one.open) && (one.membershipId === null) === (one.open === null))) return false;
  // The earnings sentence and its button come together, or neither.
  if (!isWordsOrNull(value.earnings) || !isWordsOrNull(value.toEarnings) || (value.earnings === null) !== (value.toEarnings === null)) return false;
  if (!isSentences(value.general) || !isSentences(value.wiped)) return false;
  return isWords(value.tick) && isWords(value.passwordLabel) && isWordsOrNull(value.codeLabel) && isWords(value.button) && isWords(value.noAnswer);
}

/** Whether the answer to the press says, whole, that the account is deleted. */
export function isDeleteDone(value: unknown): value is AppDeleteDone {
  return isThing(value) && value.done === true && isWords(value.said);
}

/**
 * One sentence for the first screen to say: after a deletion every screen of the person is gone,
 * and the first screen is where they land. Kept only in the app's memory. The first screen reads
 * it when it is drawn and forgets it when it goes (`keepForFront(null)`), so it is said on one
 * visit of that screen and never again.
 */
let kept: string | null = null;
export function keepForFront(words: string | null): void {
  kept = words;
}
export function forFront(): string | null {
  return kept;
}
