/**
 * What a person whose account is paused reads on the page that says so (src/app/paused/page.tsx), and the
 * look-up for the saved reason of a pause: the area "paused-account-terms"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4i; rule 2 of that part).
 *
 * Why an account is paused is written down as English text at the moment of the pause (`user.pausedReason`), by
 * the app or by the founder, and shown again later, perhaps to a reader of another language. What is SAVED stays
 * exactly as it is: the steps go on writing the same English (./auto-pause-rules.ts, ./reports.ts), and the
 * founder's list of paused accounts shows that. What the paused person READS is looked up from it when it is
 * shown: `pauseReasonSaid`, below.
 *
 * Every sentence under `reasons` is, to the letter, a text that some step saves (the unit test beside this file
 * holds each against the step that writes it):
 * - the app's own pauses (./auto-pause-rules.ts): for reports, for ratings as a host or as a customer, and for
 *   "someone else took my call";
 * - a rule's title with its full stop (`RULES`, src/lib/terms.ts), which begins the reason of a pause the founder
 *   made and of the pause after an identity check under 18 (./reports.ts);
 * - the sentence that follows the rule's title in that last one.
 * What the founder typed after a rule's title is shown as typed.
 *
 * The page tells a person that their account is paused, what they can still do, and why: they rely on it, so it is
 * **an area of its own, holding only such sentences**, which a round of translating can leave out until a lawyer
 * has read it. Nothing is recorded about these sentences, and nothing saved is changed here.
 *
 * Sentences only; the look-up stands below the list. Plain: nothing of the database is read here.
 */
import { APP_NAME } from "../home/app-name";
import { sentenceLanguage } from "../home/day-names";
import type { Language } from "../home/languages";
import { saidAgain } from "../home/said-again";
import { say } from "../home/say";
import { AUTO_PAUSE } from "./auto-pause-rules";

export const PAUSED_ACCOUNT_TERMS = {
  /** The page's heading, and its name in the browser's tab. */
  title: "Your account is paused",
  canStill: "You can still sign in and see your past calls and receipts, but you cannot book, host or join calls for now.",
  /** `{reason}`: the saved reason as this reader is shown it (`reasons`, below), or as the founder typed it. */
  reason: "Reason: {reason}",
  /** "<mail>…</mail>": the address, which the page makes a link. `{supportEmail}`: where to write. */
  mistake: "If you think this is a mistake, write to <mail>{supportEmail}</mail>.",

  /** The saved reasons, each as the step that pauses writes it. `{average}`, `{raters}`: the numbers of the rule (./auto-pause-rules.ts). `{app}`: the app's name. */
  reasons: {
    reports: "Paused automatically: several different people who had paid calls with this account reported it within a short time.",
    ratingsHost: "Paused automatically: an average rating as a host of {average} or lower from {raters} or more people, counting paid calls only.",
    ratingsCustomer: "Paused automatically: an average rating as a customer of {average} or lower from {raters} or more people, counting paid calls only.",
    standIn: "Paused automatically: customers told us that someone other than this host took their calls.",
    /** After "Nobody under 18.", for the pause the app makes when an identity check gives an age under 18. */
    underageCheck: "An identity check gave an age under 18.",
    /** The titles of the rules, each with its full stop: how the reason of a pause made by a person at the app begins. */
    rules: {
      sexual: "No nudity, sexual acts or sexual services.",
      under18: "Nobody under 18.",
      impersonation: "No pretending to be someone else.",
      harassment: "No threats, harassment or hate.",
      scam: "No scams.",
      privacy: "No sharing someone's private details.",
      recording: "No recording.",
      illegal: "Nothing illegal.",
      offsite: "No paying for a {app} call outside {app}.",
      advice: "No professional advice without the right to give it.",
      spam: "No spam and no misuse of the service.",
      content: "Only post what is yours.",
    },
  },
} as const;
export type PausedAccountTerms = typeof PAUSED_ACCOUNT_TERMS;

/** What stands in the blanks of a saved reason: the rule's own numbers, written as the step that pauses writes them, and the app's name. */
const FILLS = { app: APP_NAME, average: AUTO_PAUSE.lowAverage.toFixed(1), raters: AUTO_PAUSE.minRaters };

/** One reading of the list for each language's object: the look-up is asked once for every page. */
const kept = new WeakMap<PausedAccountTerms, (text: string) => string>();

/**
 * A saved reason of a pause as a person reads it, in the reader's language.
 *
 * `said`: the area in the reader's language, `words(language, "paused-account-terms")`. `saved`: the text as the
 * database keeps it.
 *
 * A text it does not know is handed back as it is: a reason from before a sentence or a number was changed, or one
 * of another kind. Of a rule's title followed by what the founder typed, the title is said in the reader's
 * language and the rest is left as typed.
 */
export function pauseReasonSaid(said: PausedAccountTerms, saved: string, language: string): string {
  let again = kept.get(said);
  if (!again) {
    again = saidAgain([[PAUSED_ACCOUNT_TERMS.reasons, said.reasons]], FILLS, language);
    kept.set(said, again);
  }
  // One of the app's own reasons, or a rule's title alone.
  const whole = again(saved);
  if (whole !== saved) return whole;
  // A rule's title, then more. The one sentence the app itself writes after a title (the check under 18) is looked
  // up; anything else is the founder's own words and stays as typed, also where it reads like a sentence of the list.
  for (const key of Object.keys(PAUSED_ACCOUNT_TERMS.reasons.rules) as Array<keyof PausedAccountTerms["reasons"]["rules"]>) {
    const title = say(PAUSED_ACCOUNT_TERMS.reasons.rules[key] as string, FILLS, "en");
    if (!saved.startsWith(`${title} `)) continue;
    const rest = saved.slice(title.length + 1);
    return `${again(title)} ${rest === PAUSED_ACCOUNT_TERMS.reasons.underageCheck ? said.reasons.underageCheck : rest}`;
  }
  return saved;
}

/**
 * The page's line "Reason: …" for one reader. The reason stands INSIDE that sentence, so it is said in the
 * sentence's language: English while "Reason: {reason}" still waits for its translation, so that nobody reads half
 * of each.
 */
export function pauseReasonLine(said: PausedAccountTerms, saved: string, language: Language): string {
  const inside = sentenceLanguage(said.reason, PAUSED_ACCOUNT_TERMS.reason, language);
  return say(said.reason, { reason: pauseReasonSaid(inside === language ? said : PAUSED_ACCOUNT_TERMS, saved, inside) }, language);
}
