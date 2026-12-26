/**
 * Three emails about safety, written for the person who receives them, in their language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5j): a report that staff have looked at, a
 * reminder of the rules, and a paused account. Their sentences are the areas "safety-email" and
 * "safety-email-terms" (./email-words.ts); the steps that send them are in ./reports.ts.
 *
 * Each function is handed the sentences in the RECEIVER's language (`safetyEmailSaid(language)`, ./email-said.ts;
 * a test hands in a made-up translation), and writes English to the letter as these emails were written before
 * there were languages. The other emails about safety are written beside their own rules: the warning about low
 * ratings (./auto-pause-rules.ts), the face check (./face-words.ts), an ID that belongs to another account
 * (./identity-words.ts), a host who is not taking calls (src/lib/missed-calls/words.ts).
 *
 * A rule is named by its key and a pause's cause by its name: nothing here reads or cuts an English sentence. A
 * rule's title is the one the page of a paused account shows (the area "paused-account-terms"); what a person at
 * the app typed is written as typed.
 *
 * No database and no network.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { insideSaid } from "@/lib/home/day-names";
import { ENGLISH } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { AUTO_PAUSE, type PauseCause } from "./auto-pause-rules";
import { ENGLISH_SAFETY_EMAIL, SAFETY_EMAIL_TERMS, type SafetyEmailWords } from "./email-words";
import { PAUSED_ACCOUNT_TERMS, type PausedAccountTerms } from "./paused-words";

/** The titles of the rules, each with its full stop ("No scams."): the area "paused-account-terms". */
type RuleTitles = PausedAccountTerms["reasons"]["rules"];
/** A rule's key, as `RULES` (src/lib/terms.ts) names it. */
export type RuleKey = keyof RuleTitles;
export const isRuleKey = (key: string): key is RuleKey => Object.hasOwn(PAUSED_ACCOUNT_TERMS.reasons.rules, key);

/** What these emails are written from: the two areas and the frame, and the titles of the rules as the receiver reads them. */
export type SafetyEmailSaid = SafetyEmailWords & { rules: RuleTitles };

/** The same in English. */
export const ENGLISH_SAFETY_SAID: SafetyEmailSaid = { ...ENGLISH_SAFETY_EMAIL, rules: PAUSED_ACCOUNT_TERMS.reasons.rules };

type Email = { subject: string; text: string };

/** A rule's title in one language's words, filled. */
const titleIn = (rules: RuleTitles, rule: RuleKey, language: string): string => say(rules[rule] as string, { app: APP_NAME }, language);

/** What the app decided about the money of a call reported with "Someone else took my call", where the reporter is emailed it. */
export type ReportFound = "notCharged" | "charged" | "nothingLeft";

/** The email to the person who made a report, when staff close it. */
export function reportClosedEmail(said: SafetyEmailSaid, input: { name: string; reference: number }): Email {
  const { own, frame, language } = said;
  const reference = String(input.reference);
  return { subject: say(own.reportClosedSubject, { reference }, language), text: [frame.hi(input.name), "", say(own.reportClosed, { reference }, language), "", own.reportAgain].join("\n") };
}

/**
 * The one email to the customer who reported "Someone else took my call": what became of the call's money, once the
 * app has decided it (plans/179-someone-else-took-my-call-without-staff.md, part 1, decision 4).
 */
export function reportMoneyEmail(said: SafetyEmailSaid, input: { name: string; reference: number; found: ReportFound }): Email {
  const { terms, frame, language } = said;
  const reference = String(input.reference);
  const found = input.found === "notCharged" ? terms.reportClosedNotCharged : input.found === "charged" ? terms.reportClosedCharged : terms.reportClosedNothingLeft;
  return { subject: say(terms.reportMoneySubject, { reference }, language), text: [frame.hi(input.name), "", say(found, { reference }, language)].join("\n") };
}

/**
 * A rule in short, on a line of its own: its title and what it means. The title stands INSIDE that line, so it is
 * said in the line's language: English while the line still waits for its translation. A rule with nothing more to
 * say is its title alone (and the space the email has always had after it).
 */
function ruleLine(said: SafetyEmailSaid, rule: RuleKey): string {
  const { terms, rules, language } = said;
  const title = { said: titleIn(rules, rule, language), english: titleIn(PAUSED_ACCOUNT_TERMS.reasons.rules, rule, ENGLISH) };
  if (!Object.hasOwn(terms.rules, rule)) return `${title.said} `;
  const key = rule as keyof typeof terms.rules;
  return say(terms.rules[key] as string, { title: insideSaid(title, terms.rules[key], SAFETY_EMAIL_TERMS.rules[key], language), app: APP_NAME }, language);
}

/**
 * A reminder of the rules, sent by a person at the app. `note`: what that person typed, written as typed, or
 * nothing. `rulesUrl`: the page of the rules.
 */
export function warningEmail(said: SafetyEmailSaid, input: { name: string; rule: RuleKey; note: string; rulesUrl: string; supportEmail: string }): Email {
  const { own, terms, frame, language } = said;
  return {
    subject: say(own.warningSubject, { app: APP_NAME }, language),
    text: [
      frame.hi(input.name),
      "",
      say(own.warningLead, { app: APP_NAME }, language),
      "",
      ruleLine(said, input.rule),
      "",
      ...(input.note ? [input.note, ""] : []),
      say(terms.warningKeep, { url: input.rulesUrl, supportEmail: input.supportEmail }, language),
    ].join("\n"),
  };
}

/**
 * Why an account is paused, by a name: one of the app's own pauses (`PauseCause`), the pause after an identity
 * check that gave an age under 18, or a pause a person at the app made for a rule, with what they typed.
 */
export type PauseWhy = PauseCause | { kind: "underage" } | { kind: "rule"; rule: RuleKey; note: string };

/** The first paragraph of the email about a pause: that the account is paused, and why. */
export function pausedWhySaid(said: SafetyEmailSaid, why: PauseWhy): string {
  const { terms, rules, language } = said;
  const numbers = { average: AUTO_PAUSE.lowAverage.toFixed(1), raters: AUTO_PAUSE.minRaters, app: APP_NAME };
  if (why.kind === "reports") return say(terms.pausedReports, { app: APP_NAME }, language);
  if (why.kind === "ratings") return say(why.as === "host" ? terms.pausedRatingsHost : terms.pausedRatingsCustomer, numbers, language);
  if (why.kind === "standIn") return say(terms.pausedStandIn, { app: APP_NAME }, language);
  if (why.kind === "underage") return say(terms.pausedUnderage, { app: APP_NAME }, language);
  // The rule stands on a line of its own, as the receiver's page of a paused account names it, and what the person
  // at the app typed follows it as typed.
  return `${terms.pausedRule}\n\n${titleIn(rules, why.rule, language)}${why.note ? ` ${why.note}` : ""}`;
}

/** The email to a person whose account is paused: why, what the pause stops, and where to write. */
export function pausedEmail(said: SafetyEmailSaid, input: { name: string; why: PauseWhy; supportEmail: string }): Email {
  const { terms, frame, language } = said;
  return {
    subject: say(terms.pausedSubject, { app: APP_NAME }, language),
    text: [frame.hi(input.name), "", pausedWhySaid(said, input.why), "", say(terms.pausedMeans, { supportEmail: input.supportEmail }, language)].join("\n"),
  };
}
