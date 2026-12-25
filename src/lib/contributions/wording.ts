/**
 * The sentences a person sees before they contribute, the box they tick for a monthly
 * contribution, and their version (plans/23, "Contributing once", "Contributing monthly"). One
 * place: the page shows them from here and `start.ts` records the version, so the two can never
 * differ. Change a sentence, change the version.
 *
 * The sentences themselves, and today's box, are written in ./contribution-terms-words.ts (the area
 * "contribution-terms"; plans/171-the-app-in-your-language/04-everything-else.md, piece 4k). They moved there
 * letter for letter, so the version did not change. Here they are filled with one contribution's numbers and said
 * in a reader's words: English when none are handed in, word for word as before. What is RECORDED with a
 * contribution is the version below and nothing else, and the email that confirms a monthly contribution quotes
 * the box in English: a translation changes no version and nothing that is written down.
 */
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { CONTRIBUTION_TERMS, type ContributionTerms } from "./contribution-terms-words";
export const CONTRIBUTION_WORDING_VERSION = "2026-12-24";

const money = moneyText;

/** What a person agrees to before they contribute, in one reader's language (the area "contribution-terms"). */
export type ContributionTermsSaid = { terms: ContributionTerms; language: string };

export const ENGLISH_CONTRIBUTION_TERMS: ContributionTermsSaid = { terms: CONTRIBUTION_TERMS, language: "en" };

/** What the page says before they pay, with this contribution's numbers in it. `said`: the reader's words; without them English. */
export function summarySentences(input: { kind: "once" | "monthly"; amountCents: number; hostName: string; projectName: string }, said: ContributionTermsSaid = ENGLISH_CONTRIBUTION_TERMS): string[] {
  const { kind, amountCents, hostName, projectName } = input;
  const { terms, language } = said;
  const amount = money(amountCents);
  return [
    say(kind === "monthly" ? terms.payMonthly : terms.payOnce, { amount }, language),
    kind === "monthly" ? terms.heldMonthly : terms.heldOnce,
    terms.bank,
    say(terms.supports, { host: hostName, project: projectName }, language),
    terms.noCharity,
    say(terms.givingBack, { host: hostName }, language),
    ...(kind === "monthly" ? [terms.stopAnyTime] : []),
  ];
}

/**
 * The box as it read in every version of the wording. Old ones are never taken out: the email that
 * confirms a monthly contribution quotes the box the person ticked, and that can be an older one
 * (someone who sent the form before a change and finished the card step after it).
 * Since 2026-11-20 it says "or sooner", because a bank can shorten a hold: the box is what the person
 * agrees to, so it must not promise more than the sentences beside it (the legal review of that day).
 * Since 2026-12-10 it names the app as it is called now (plans/109-the-apps-name-in-one-place.md). The two
 * before it say "Connect", typed out, because that is what those people read. When the app's name changes
 * again: type today's name into the newest box here, and add a new one below it that reads `APP_NAME`.
 * "2026-12-24" changes no word of the box: the sentences beside it name the account page "My account" and its list
 * "Projects I support" where they said "Your account" and "Projects you support", and a change of the sentences
 * is a new version.
 */
const BOXES: Record<string, (amount: string) => string> = {
  "2026-11-19": (amount) => `I agree that Connect holds ${amount} on my card today and every month, and takes it three days later each time, until I cancel.`,
  "2026-11-20": (amount) => `I agree that Connect holds ${amount} on my card today and every month, and takes it three days later each time, or sooner if my bank shortens the hold, until I cancel.`,
  "2026-12-10": (amount) => `I agree that Creator Blvd holds ${amount} on my card today and every month, and takes it three days later each time, or sooner if my bank shortens the hold, until I cancel.`,
  // Today's box is a sentence of the area "contribution-terms": the one a page says in the reader's language.
  "2026-12-24": (amount) => say(CONTRIBUTION_TERMS.box, { app: APP_NAME, amount }, "en"),
};

/**
 * The box a person ticks for a monthly contribution, IN ENGLISH: today's, or the one of the version they agreed
 * to. A version this file does not know (there is none) reads as today's. For what is written down and sent: the
 * email that confirms a monthly contribution quotes it.
 */
// plans/171, part 5. (The confirming email, ./emails.ts, quotes the box from here and stays English.)
export function agreementBox(amountCents: number, version: string = CONTRIBUTION_WORDING_VERSION): string {
  return (BOXES[version] ?? BOXES[CONTRIBUTION_WORDING_VERSION])(money(amountCents));
}

/** Today's box as the page before paying shows it, in the reader's words. In English it is `agreementBox` to the letter. */
export function agreementBoxSaid(amountCents: number, said: ContributionTermsSaid = ENGLISH_CONTRIBUTION_TERMS): string {
  return say(said.terms.box, { app: APP_NAME, amount: money(amountCents) }, said.language);
}
