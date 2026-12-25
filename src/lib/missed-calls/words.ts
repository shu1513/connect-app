/**
 * What a host is written, and what the founder reads, when she is paused for missed calls
 * (plans/99-host-misses-calls.md): her emails and the Admin page's lines. Plain words and plain logic: nothing
 * here reads anything.
 *
 * The box on her home page and her Hosting page, and what "Take calls again" answers, are the areas "calls-pause"
 * and "calls-pause-refusals" (./pause-words.ts; plans/171, part 3, piece 3r), said in her language.
 * `MISSED_CALLS_WORDS` below keeps their English under the names they had, for the founder's pages and the
 * check scripts; no screen of hers reads it any more.
 *
 * Her emails are written in HER language (plans/171, part 5, piece 5j): their sentences are in the area
 * "safety-email-terms" (src/lib/safety/email-words.ts), and `pauseEmail` and `awayEmail` are handed them as she
 * reads them (`safetyEmailSaid`, src/lib/safety/email-said.ts). The founder's email stays English, here.
 */
import { AWAY, AWAY_DAYS, type PauseLift } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";
import { insideSaid, sentenceLanguage, type Inside } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LIST_WORDS, listSaid, type ListWords } from "@/lib/home/list-words";
import { say } from "@/lib/home/say";
import { ENGLISH_SAFETY_EMAIL, SAFETY_EMAIL_TERMS, type SafetyEmailWords } from "@/lib/safety/email-words";
import { awayRanOutSaid, CALLS_PAUSE_REFUSALS, CALLS_PAUSE_WORDS, onlyAppSaid, takingAgainSaid, type CallsPauseRefusals } from "./pause-words";

export { pauseBox, type MissedCall, type PauseBox } from "./pause-words";

export const MISSED_CALLS_WORDS = {
  title: CALLS_PAUSE_WORDS.title,
  button: CALLS_PAUSE_WORDS.button,
  /** After the press. Only members whose membership was paused meanwhile are written to (plans/155, rule 6a), and they are named only when there are some. */
  takingAgain: (membersTold: boolean) => takingAgainSaid(CALLS_PAUSE_WORDS, membersTold),
  /** After an admin's press. A pause for being away (`away`, plans/155) leaves her count of missed calls as it was, so nothing is said about it. */
  adminLifted: (membersTold: boolean, away = false) => `She can take calls again.${membersTold ? " Her paused members have been told." : ""}${away ? "" : " Her count of missed calls starts from zero."}`,
  /** An admin's press on a host who is taking calls already (she lifted it herself a moment ago, say). */
  adminNothing: "She is already taking calls. Nothing was changed.",
  /** A press that is refused: only Connect can lift this pause. */
  onlyConnect: (supportEmail: string) => onlyAppSaid(CALLS_PAUSE_REFUSALS, supportEmail, ENGLISH),
  accountPaused: CALLS_PAUSE_REFUSALS.accountPaused,

  /** On the Admin page's list of people. */
  adminLine: (lift: string | null, reason: string | null = null) =>
    reason === AWAY
      ? `Not taking calls: away for ${AWAY_DAYS} days while requests ran out. She can lift this herself.`
      : lift === "admin"
        ? "Not taking calls: missed her next call after starting again. Only an admin can lift this."
        : "Not taking calls: missed two booked calls in a row. She can lift this herself.",

  /** The box of a host who was away (plans/155): how many requests ran out meanwhile. One sentence, and the button. */
  awayRanOut: (ranOut: number) => awayRanOutSaid(CALLS_PAUSE_WORDS, ranOut, ENGLISH),
  adminButton: "Let her take calls again",
} as const;

/**
 * What her emails are written from: the areas "safety-email" and "safety-email-terms" with the frame, as she reads
 * them, and three things other areas hold already: the name of the button on her home page (the area
 * "calls-pause"; it stands inside a sentence, so it comes in her words and in English), "Only {app} can start your
 * hosting again. Write to {supportEmail}." (the area "calls-pause-refusals"), and how a list is joined before its
 * last two things (the area "lists").
 */
export type CallsEmailSaid = SafetyEmailWords & { button: Inside; onlyApp: CallsPauseRefusals["onlyApp"]; lists: Pick<ListWords, "start" | "middle"> };

/** The same in English. */
export const ENGLISH_CALLS_EMAIL: CallsEmailSaid = { ...ENGLISH_SAFETY_EMAIL, button: CALLS_PAUSE_WORDS.button, onlyApp: CALLS_PAUSE_REFUSALS.onlyApp, lists: LIST_WORDS };

/**
 * A call she missed, as an email names it: who waited, and when it was to start, written out in her time zone.
 * `when` is a finished text, or a function that writes the moment in the language it is asked for: the moment
 * stands inside a sentence and follows that sentence's language (`momentWritten`, src/lib/moment-written.ts).
 */
export type MissedInEmail = { name: string; when: string | ((written: Language) => string) };

/** The calls in a row for the founder's email, in English as everything the founder is emailed: each call with its time already written out. */
const listedPlain = (missed: { name: string; when: string }[]): string => missed.map((call, index) => `${index === 0 ? "" : index === missed.length - 1 ? ", and " : ", "}with ${call.name} on ${call.when}`).join("");

/**
 * The paragraph that says why, with the calls she missed where some are known. The calls stand INSIDE that
 * sentence, so each of them, its moment and the words between them follow the sentence's language: English while
 * the sentence still waits for its translation.
 */
function whySaid({ terms, lists, language }: CallsEmailSaid, key: "missedTwo" | "missedNext", missed: MissedInEmail[]): string {
  if (missed.length === 0) return terms[`${key}None`];
  // Hers only when BOTH are translated, the sentence and the "with Ben on …" that stands in it: with one of them
  // still waiting the whole paragraph is English, so that no English "with Ben on" holds a day in her language.
  const hers = sentenceLanguage(terms[key], SAFETY_EMAIL_TERMS[key], language) === language && sentenceLanguage(terms.missedCall, SAFETY_EMAIL_TERMS.missedCall, language) === language;
  const inside = hers ? language : ENGLISH;
  const [own, joined] = hers ? [terms, lists] : [SAFETY_EMAIL_TERMS, LIST_WORDS];
  const each = missed.map((call) => say(own.missedCall, { name: call.name, when: typeof call.when === "string" ? call.when : call.when(inside) }, inside));
  return say(own[key], { calls: listSaid({ ...own.missedList, start: joined.start, middle: joined.middle }, each, inside) }, inside);
}

/** The email to the host at the moment of the pause, in her language (`said`; left out: English, for the tests). */
export function pauseEmail(input: { name: string; lift: PauseLift; missed: MissedInEmail[]; supportEmail: string; homeUrl: string }, said: CallsEmailSaid = ENGLISH_CALLS_EMAIL): { subject: string; text: string } {
  const { terms, frame, language } = said;
  const { name, lift, missed, supportEmail, homeUrl } = input;
  const follows = say(terms.callsMeans, { app: APP_NAME }, language);
  if (lift === "host") {
    return {
      subject: say(terms.callsSubject, { app: APP_NAME }, language),
      text: `${[
        frame.hi(name),
        whySaid(said, "missedTwo", missed),
        follows,
        say(terms.callsStartAgain, { button: insideSaid(said.button, terms.callsStartAgain, SAFETY_EMAIL_TERMS.callsStartAgain, language) }, language),
        say(terms.callsNextMiss, { app: APP_NAME }, language),
        homeUrl,
      ].join("\n\n")}\n`,
    };
  }
  return {
    subject: say(terms.callsAgainSubject, { app: APP_NAME }, language),
    text: `${[frame.hi(name), whySaid(said, "missedNext", missed), follows, onlyAppSaid(said, supportEmail, language)].join("\n\n")}\n`,
  };
}

/**
 * The one email to a host who is paused for being away (plans/155, rule 10), in her language. No reminder follows
 * it. It says what the pause does and what it leaves alone: her booked calls stay booked.
 */
export function awayEmail(input: { name: string; ranOut: number; homeUrl: string }, said: CallsEmailSaid = ENGLISH_CALLS_EMAIL): { subject: string; text: string } {
  const { terms, frame, language } = said;
  return {
    subject: say(terms.callsSubject, { app: APP_NAME }, language),
    text: `${[
      frame.hi(input.name),
      // One request, or a count that was lost, is "a request for a call".
      say(terms.awayRanOut, { app: APP_NAME, days: AWAY_DAYS, count: Math.max(1, input.ranOut) }, language),
      terms.awayMeans,
      say(terms.awayStartAgain, { button: insideSaid(said.button, terms.awayStartAgain, SAFETY_EMAIL_TERMS.awayStartAgain, language) }, language),
      input.homeUrl,
    ].join("\n\n")}\n`,
  };
}

/** The founder's email when a host is paused the second time: the only moment this rule needs a person. */
export function founderEmail(input: { name: string; email: string; handle: string; missed: { name: string; when: string }[]; adminUrl: string }): { subject: string; text: string } {
  const calls = input.missed.length > 0 ? ` (${listedPlain(input.missed)})` : "";
  return {
    subject: "A host missed her next call after starting again",
    text: `${input.name} (${input.email}, page ${input.handle}) was paused for two missed calls in a row, started taking calls again herself, and was not there for her next booked call${calls}.\n\nThe app has paused her hosting again. Her coming calls are cancelled at no charge, nobody can book her, and her members' unused time goes back to them at the end of their month. Only an admin can let her take calls again:\n\n${input.adminUrl}\n\nNothing has to be done unless she writes in.\n`,
  };
}
