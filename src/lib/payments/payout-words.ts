/**
 * Where a host's payout account stands, in words: the sentences of the website's "Getting paid"
 * section and of its return page from Stripe that the phone app says too
 * (plans/45-phone-apps/14b-outside-pages.md).
 *
 * The sentences themselves stand in the area "payouts" now (src/lib/home/getting-paid-words.ts;
 * plans/171, piece 3h), and every screen reads them there, in the reader's language. This is the same
 * list in English, word for word, under the names it had: the check scripts and the tests read it, and
 * so does the apps' earnings screen until its own piece moves it (plans/171, part 3, piece 3i).
 *
 * Only the payout account itself is here. What the website says about earnings, collecting them
 * and the fee is not, and is never sent to the app from here: that is another part.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { GETTING_PAID_WORDS } from "@/lib/home/getting-paid-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { ID_CHECK_WORDS } from "@/lib/home/id-check-words";
import { say } from "@/lib/home/say";

const PAID = GETTING_PAID_WORDS;

export const PAYOUT_WORDS = {
  // The jump link's word (the area "hosting"): a sentence stands once.
  title: HOSTING_FRAME_WORDS.jump.paid,
  off: PAID.off,
  ready: PAID.ready,
  readyOnReturn: PAID.readyOnReturn,
  notReady: PAID.notReady,
  notStarted: PAID.notStarted,
  lastKnown: PAID.lastKnown,
  notCheckedOnReturn: PAID.notCheckedOnReturn,
  setUp: PAID.setUp,
  goOn: PAID.goOn,
  update: PAID.update,
  notStartedNow: PAID.notStartedNow,
  // Said by the phone app only.
  needsProfile: PAID.needsProfileApp,
  paused: PAID.paused,
  // The page after the identity check says these two (the area "id-check"): a sentence stands once.
  backTitle: ID_CHECK_WORDS.done.title,
  back: say(PAID.back, { app: APP_NAME }, "en"),
  backButton: say(ID_CHECK_WORDS.done.button, { app: APP_NAME }, "en"),
} as const;
