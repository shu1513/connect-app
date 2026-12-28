/**
 * A tip's own pages, as the website says them (plans/171-the-app-in-your-language/04-everything-else.md, piece
 * 4k): the page before the card step with the box that asks once more before a large one, the tip's reading of
 * the page it lives on afterwards (a contribution's page: src/app/contributions/[id]/page.tsx), and what the
 * host's two buttons on the call's results answer with.
 *
 * **Only the website says these.** The phone stores do not allow a tip in the apps, so this file lives beside the
 * tip's rules, its area, "tip-page", is not one the apps carry, and no file of the door for the phone apps reads
 * it (./contribution-words.test.ts holds all three).
 *
 * The page before the card step invites with "thank-you", as the box after a call does (the founder, 23 December
 * 2026); the tip that was given, like the records and the terms, says "tip". Each sentence is the English it was
 * before it moved here.
 *
 * Not here, because a sentence stands once: the box after a call and the line of a tip (the area "tip", whose
 * `link`, "Send a thank-you", is also this page's name in the browser's tab, and whose `sure` is the box's
 * sentence), what a person agrees to before the card step (the area "tip-terms"), what a tip is refused with
 * (the areas "tip-refusals" and "contribution-refusals"), everything a tip's page shares with a
 * contribution's (the areas "contribution" and "contribution-terms"), and "your host", for a host whose page
 * cannot be read (the area "membership").
 *
 * What goes into a blank: the host's name, an amount of money ("$5.00"). "<page>…</page>": the words that lead
 * back to the call's page.
 *
 * Sentences only.
 */
export const TIP_PAGE_WORDS = {
  // ---- The page before the card step.
  /** The way back to the call's results. */
  backToCall: "← My call with {host}",
  title: "A thank-you for {host}",
  /** `problem`: why the amount cannot be used, a sentence of its own. */
  chooseOnCall: "{problem} <page>Choose an amount on the call's page.</page>",
  /** The button that says yes in the box that asks once more before a tip of $100.00 or more. (Its "Cancel" is the area "notify"'s.) */
  confirm: "Confirm",

  // ---- The card step of a tip whose payment processing fee follows the card (plans/182, decision 12).
  /** The button under the card while the fee is not known yet. Nothing is held by it: the next press does that. */
  seeFee: "Continue",
  /** Stripe could not be asked about the card that was typed. */
  feeNotKnown: "We could not read your card just now. Please try again.",

  // ---- The tip's own page, after the card step.
  heading: "My tip for {host}",
  complete: "This tip is complete.",
  ended: "This tip has ended.",

  // ---- What the host's buttons on the call's results answer with.
  lettingGo: "The tip is being let go. This page says so once that is done.",
  refundOnWay: "The refund of {amount} is on its way to the customer's card.",
} as const;
export type TipPageWords = typeof TIP_PAGE_WORDS;
