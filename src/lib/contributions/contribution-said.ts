/**
 * The words of a contribution's pages and of a tip's own pages in one reader's language, as the functions in
 * ./contribution-page.ts and ./wording.ts take them (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4k).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which those two
 * never do: they are plain, and say English when they are handed nothing.
 *
 * For the server only, and for the website only: no file of the door for the phone apps reads it.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import type { ContributionSaid } from "./contribution-page";
import { ContributionError } from "./rules";
import type { ContributionTermsSaid } from "./wording";

/**
 * The three areas of the pages' own, and the sentences that stand once, in another area: the way back to the
 * account page (the area "cards"), "Waiting for my card." (the area "account-web"), "One moment…" (the area
 * "app"), "Checking…" (the area "home"), "Check again", the payment that could not be confirmed yet and "the
 * host" (the area "call"), "Cancel" (the area "notify"), four sentences of a tip's line with the row of two
 * sentences (the area "tip"), and what a membership's card step said first: "your host", "Continue to the card
 * step", "Pay now" and the line beside them (the area "membership"), and the card form's four sentences (the area
 * "membership-web"). Those two areas are read here for the website's pages only.
 */
export function contributionSaid(language: Language): ContributionSaid {
  const call = words(language, "call");
  const tip = words(language, "tip");
  const membership = words(language, "membership");
  const cardForm = words(language, "membership-web");
  return {
    own: words(language, "contribution"),
    terms: words(language, "contribution-terms"),
    tipPage: words(language, "tip-page"),
    shared: {
      backToAccount: words(language, "cards").backToAccount,
      waitingCard: words(language, "account-web").waitingCard,
      oneMoment: words(language, "app").oneMoment,
      checking: words(language, "home").checking,
      checkAgain: call.payCheckAgain,
      notConfirmed: call.owedNotConfirmedWeb,
      cancel: words(language, "notify").cancel,
      theHost: call.theHost,
      yourHost: membership.yourHost,
      toCardStep: membership.cardContinue,
      payNow: membership.payNowButton,
      nextStepCard: membership.payNowSmall,
      bankNotApproved: cardForm.bankDidNotApprove,
      cardNotUsed: cardForm.cardNotUsed,
      bankWants: cardForm.bankWantsApproval,
      toBank: cardForm.toMyBank,
      problem: tip.problem,
      taken: tip.taken,
      paidBack: tip.paidBack,
      onItsWay: tip.onItsWay,
      row: tip.row,
    },
    language,
  };
}

/** What a person agrees to before they contribute, in the reader's language (the area "contribution-terms"). */
export function contributionTermsSaid(language: Language): ContributionTermsSaid {
  return { terms: words(language, "contribution-terms"), language };
}

/**
 * A refusal that was not thrown but answered as its English sentence (`whyNotContribute` in ./start.ts, `refusal`
 * in ./tip-rules.ts: each a sentence without a blank of an area made for refusals), said in the reader's
 * language. Any other text is shown as it came.
 */
export function refusedSaid(text: string, language: Language): string {
  return refusalSaid(new ContributionError(text), language);
}
