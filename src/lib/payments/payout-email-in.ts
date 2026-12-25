/**
 * One receiver's words for the emails about money that goes to a host
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5h): the two areas of
 * ./payout-email-words.ts, the two sentences her earnings box says to the letter, the names of the buttons and
 * parts of her Hosting page that stand inside a sentence, and the frame every email shares.
 *
 * The functions that write an email take this as their last argument. Left out, it is English, to the letter
 * what each email wrote before there were languages: so a unit test or a check script that asks for the English
 * words calls them as it always did. The server makes one for a receiver's language in ./payout-email-said.ts; a
 * test hands in a made-up one.
 *
 * A plain file with nothing of the server in it.
 */
import { EMAIL_FRAME, emailFrameIn, type EmailFrame } from "@/lib/email-frame-words";
import { insideSaid, type Inside } from "@/lib/home/day-names";
import { GETTING_PAID_WORDS, type GettingPaidWords } from "@/lib/home/getting-paid-words";
import { HOSTING_FRAME_WORDS, type HostingFrameWords } from "@/lib/home/hosting-frame-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { EARNINGS_TERMS, type EarningsTerms } from "./earnings-box-words";
import { PAYOUT_EMAIL, PAYOUT_EMAIL_TERMS, type PayoutEmail, type PayoutEmailTerms } from "./payout-email-words";

export type PayoutEmailSaid = {
  /** The receiver's language (src/lib/receiver-language.ts). */
  language: Language;
  /** The area "payout-email". */
  email: PayoutEmail;
  /** The area "payout-email-terms". */
  terms: PayoutEmailTerms;
  /** The two sentences her earnings box says of a collection, word for word (the area "earnings-terms"). */
  box: Pick<EarningsTerms["last"], "nothingConfirmed" | "nothingSent">;
  /**
   * What a sentence names in quotes, as her screens say it, beside its English: which of the two is written
   * depends on the sentence around it (`quotedIn` below).
   */
  names: {
    /** The button "Collect earnings" of her earnings box. */
    collect: Inside;
    /** The part "My earnings" of her Hosting page. */
    earnings: Inside;
    /** The part "Getting paid" of her Hosting page. */
    gettingPaid: Inside;
    /** The button "Update its bank details at Stripe" under the payout account she had before she moved. */
    updateEarlier: Inside;
  };
  /** "Hi Sam," and the last lines (the area "email-frame"). */
  frame: EmailFrame;
};

/** The words of the areas these emails read, in one language. */
export type PayoutEmailAreas = { email: PayoutEmail; terms: PayoutEmailTerms; earningsTerms: EarningsTerms; hosting: HostingFrameWords; payouts: GettingPaidWords; frame: EmailFrame };

/** One receiver's words, from the areas as her language has them. */
export function payoutEmailIn(areas: PayoutEmailAreas, language: Language): PayoutEmailSaid {
  return {
    language,
    email: areas.email,
    terms: areas.terms,
    box: areas.earningsTerms.last,
    names: {
      collect: { said: areas.earningsTerms.collectButton, english: EARNINGS_TERMS.collectButton },
      earnings: { said: areas.hosting.app.earnings, english: HOSTING_FRAME_WORDS.app.earnings },
      gettingPaid: { said: areas.hosting.jump.paid, english: HOSTING_FRAME_WORDS.jump.paid },
      updateEarlier: { said: areas.payouts.earlierButton, english: GETTING_PAID_WORDS.earlierButton },
    },
    frame: areas.frame,
  };
}

/** English: what every one of these emails wrote before there were languages. */
export const PAYOUT_EMAIL_IN_ENGLISH: PayoutEmailSaid = payoutEmailIn(
  { email: PAYOUT_EMAIL, terms: PAYOUT_EMAIL_TERMS, earningsTerms: EARNINGS_TERMS, hosting: HOSTING_FRAME_WORDS, payouts: GETTING_PAID_WORDS, frame: emailFrameIn(EMAIL_FRAME, ENGLISH) },
  ENGLISH,
);

/**
 * A button's or a part's name inside ONE sentence: in the receiver's words once that sentence is translated, in
 * English while it still waits, so that no sentence is half one language and half another. `sentence`: as the
 * receiver's words have it; `english`: the same entry of the English object.
 */
export const quotedIn = (said: PayoutEmailSaid, thing: Inside, sentence: string, english: string): string => insideSaid(thing, sentence, english, said.language);

/**
 * The text of an email that goes to her address alone, with no message in the app (a host who deleted her account
 * or can no longer sign in): the words, a blank line, and the plain last lines.
 */
export const emailOnlyText = (text: string, said: PayoutEmailSaid = PAYOUT_EMAIL_IN_ENGLISH): string => `${text}\n\n${said.frame.footer()}`;
