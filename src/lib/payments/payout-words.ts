/**
 * Where a host's payout account stands, in words: the sentences of the website's "Getting paid"
 * section and of its return page from Stripe that the phone app says too
 * (plans/45-phone-apps/14b-outside-pages.md). One file, so that the two cannot drift apart.
 *
 * Only the payout account itself is here. What the website says about earnings, collecting them
 * and the fee is not, and is never sent to the app from here: that is another part.
 */
import { APP_NAME } from "@/lib/home/app-name";

export const PAYOUT_WORDS = {
  title: "Getting paid",
  off: "Paid calls are switched off because Stripe is not set up.",
  ready: "Your payout account is ready. You can host paid calls.",
  readyOnReturn: "Your payout account is ready.",
  notReady:
    "Your payout account is not ready yet. Stripe may still be checking your details, which can take a few minutes: look at this page again. If Stripe needs something more from you, you can continue the setup below. If the setup cannot be continued, write to support.",
  // The founder's wording (24 December 2026): one short sentence, nothing about what Stripe collects.
  notStarted: "To receive paid calls, set up a payout account with Stripe here.",
  lastKnown: "We could not check your payout account with Stripe just now. What is shown here is what we last knew.",
  notCheckedOnReturn: "We could not check your payout account with Stripe just now. Please try again in a minute.",
  setUp: "Set up payouts",
  goOn: "Continue payout setup",
  update: "Update my payout details at Stripe",
  notStartedNow: "Payout setup could not be started. Please try again.",
  // Said by the phone app only.
  needsProfile: "To host paid calls you set up a payout account at Stripe. First send your host profile: the account is opened for the country you are based in.",
  paused: "Your account is paused, so the payout setup cannot be opened at the moment.",
  backTitle: "Thank you",
  back: `Return to the ${APP_NAME} app to see where your payout account stands. You can close this page.`,
  backButton: `Return to the ${APP_NAME} app`,
} as const;
