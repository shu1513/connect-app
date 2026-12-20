/**
 * The sentences of "available now", kept in one place so that the website's pages and the phone app
 * say the same (plans/45-phone-apps/11-available-now.md): the host's switch and her waiting
 * requests, what a customer reads before asking for a call now, and the wait for her answer.
 *
 * Where the phone app needs other words (it has no tab to keep open, and no Hosting page), one
 * function gives both, so the two cannot drift apart unnoticed.
 *
 * Plain words only, with nothing of the server in them: the website's live panels run in the
 * browser and read this file too. (So an amount of money is handed in already written, "$40.00".)
 */
import type { Part } from "./book-words";
import { NOW, PAY_AFTER } from "./now-rules";
import { APP_NAME } from "@/lib/home/app-name";

type Where = "website" | "app";

export const NOW_WORDS = {
  // --- The host's side ---
  title: "Available now",
  intro: `For calls right away, outside your calendar. People on your page see "Available now" and can ask for a call that starts the moment you accept. You have ${NOW.answerMinutes} minutes to answer each request. You are charged nothing; the customer pays for the time you are both in the call.`,
  /** In place of the switch, for a host who cannot be booked at all yet, or cannot be paid yet. */
  /** She is paused for missed calls (plans/99-host-misses-calls.md): the box on her home page says why and how to start again. */
  notTakingCalls: "You are not taking calls at the moment, so you cannot be available now.",
  notApproved: "To be available now, your profile must be approved and your calendar set up (at least one call length and some hours).",
  /** The same place on the home page, for a host who has hidden her page herself (plans/88-available-now-on-home.md): the button's name is the Hosting page's. */
  pageHidden: 'Your page is hidden, so nobody can ask you for a call. To be available now, press "Stop hiding my profile" on the Hosting page.',
  /** Said to a host who presses the switch while a call of hers is under way: nobody could be offered "Call now" then (plans/61-walk-findings.md). */
  callUnderWay: "You have a call under way. You can be available now when it is over.",
  /** In the 10 minutes before something she is taken for (plans/85-call-now-pay-after.md, decision 12). `time`: its start, as "2:00 PM". */
  bookedSoon: (time: string) => `You have a booked call at ${time}. You can be available now after it.`,
  noPayout: (where: Where) => (where === "app" ? "Finish your payout setup before you can be available now." : "Finish your payout setup on the Hosting page first."),
  onHeading: "You are available now",
  /** The line under the switch while this place's own period runs: what keeps it on. */
  keepOpen: (where: Where) =>
    where === "app"
      ? `Keep the ${APP_NAME} app open and in front: you are available only while it is. Leaving the app or locking the phone switches this off at once.`
      : `You stay available as you move around ${APP_NAME} in this tab. Closing the tab switches it off, and so does leaving it hidden behind other tabs for a few minutes.`,
  /** The same line while the period that runs was started somewhere else (decision 2): this place only shows it. */
  elsewhere: (where: Where) =>
    where === "app"
      ? "You switched this on somewhere else: in a browser, or on another phone. Only that place keeps it going. This screen shows it, and you can switch it off here."
      : "You switched this on somewhere else: in another tab, or on your phone. Only that place keeps it going. You can switch it off here.",
  /** What the slide is called, for a screen reader: it has no words of its own beside it. */
  slide: "Available now",
  /** What the small "i" beside the slide in the top bar is called, for a screen reader: it opens the explanation (plans/88-available-now-on-home.md). */
  about: "What is Available now?",
  /** Folds the explanation away again. */
  close: "Close",
  /** In the explanation, while this tab keeps her on and the server has not answered for a while. */
  stale: `${APP_NAME} has not heard from this tab for a while. Check your internet connection: you may no longer be shown as available.`,
  offHeading: "You are not available right now",
  offWords: 'Slide this on when you can take a call right away. Your page then shows "Available now".',
  /**
   * Said when this place's own period has ended without the host sliding it off here (plans/84-available-now-slide.md,
   * decision 4): one sentence that names the ways it happens.
   */
  lapsed: (where: Where) =>
    where === "app"
      ? "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when you leave the app, when the connection drops, and when you switch it off somewhere else. You can slide it on again."
      : "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when the connection drops, when this tab stays hidden for a few minutes, and when you switch it off somewhere else. You can slide it on again.",
  requestsHeading: (count: number) => `Asking for a call now (${count})`,
  nobodyYet: "Nobody yet. This page updates by itself.",
  switchOnFirst: "Switch on availability to receive requests.",
  /** The countdown of one request: the clock ("1:05") stands between the two. */
  answerWithinBefore: "Answer within ",
  answerWithinAfter: ". ",
  timeUp: "Time is up; this request is ending. ",
  acceptHint: "Accepting starts the call and takes you to it.",
  accept: "Accept and start",
  decline: "Decline",
  declineAndBlock: "Decline and block",
  /** Asked before declining and blocking. (The app has no account page with the blocks on it yet.) */
  blockSure: (name: string, where: Where) => `Decline this call and block ${name}? They will not be able to ask you for a call again.${where === "app" ? "" : " You can undo a block on your account page."}`,
  blockYes: "Yes, decline and block",
  blockNo: "No",
  blockFailed: "The call was declined, but the block did not go through.",
  blockAgain: "Try the block again",
  declined: "Declined. The customer has been told.",
  declinedAndBlocked: "Declined and blocked. They cannot ask you for a call again.",
  /**
   * The website's box of people asking (plans/89-available-now-everywhere.md, decision 10): the button in the top
   * bar that brings it back after it was put aside, and what the tab's title starts with while someone is asking.
   * (The box's own "Not now" button went on 20 December 2026: plans/153-after-a-call-less-to-read.md.)
   */
  reopen: (count: number) => `Call request (${count})`,
  titleNote: "Call request",
  /** For the phone app, when a request arrives while another screen is in front. It names nobody. */
  arrived: { title: "A request for a call now", words: `Someone is asking for a call right now. You have ${NOW.answerMinutes} minutes to answer.`, open: "Show it", later: "Later" },
  notFound: "Request not found.",
  wrong: "Something went wrong. Nothing was changed. Please try again.",

  /**
   * For a host who charges, while a call now is paid for after the call (plans/85-call-now-pay-after.md, decisions
   * 11 and 18): always on her "Available now" screen, so that she is told before she takes such a call.
   */
  payAfterHost: `A call now is paid for after the call. The customer's card is checked shortly before the first ${PAY_AFTER.firstMinutes} minutes are over, and then shortly before each further hour is over. A known card (one that has already paid, for calls now, at least what ${PAY_AFTER.knownFirstMinutes} minutes with you cost, with nothing ever owed or disputed) is first checked shortly before the first ${PAY_AFTER.knownFirstMinutes} minutes are over. If a check fails, the call ends and you are not paid for the part of the call that check was for, unless the customer pays afterwards; until they pay, they cannot ask for or book a new call. So the most you can lose is about an hour and a quarter.`,
  payAfterHostFee: `Each of these checks is a payment of its own, and the fixed card fee is taken from your share for every payment, as it is for time added to a booked call. A call of up to ${PAY_AFTER.firstMinutes} minutes is one payment, a call of up to ${PAY_AFTER.firstMinutes + PAY_AFTER.moreMinutes} minutes is two (one, with a known card), and each further hour is one more.`,
  /** The one button under "Available now" on her page, where such a call is offered. */
  callNow: "Call now",
  /** One waiting request for such a call, in the host's list: it has no length and no total. `per15`: "$20.00". */
  payAfterRequest: (per15: string) => `no fixed length, ${per15} per 15 minutes`,

  // --- The customer's side ---
  goneTitle: (hostName: string) => `${hostName} is not available right now`,
  goneBack: "Back to their page",
  callTitle: (hostName: string) => `Call ${hostName} now`,
  pointsTitle: "How a call now works",
  /** The button of the step with a tick box, in a phone app that still has one. (The website's box has "Call now": `callNow`.) */
  button: (paid: boolean) => (paid ? "Save my card and ask now" : "Ask now"),
  /**
   * The website's box under "Available now" (plans/151-call-now-starts-at-accept.md, part 5): the one line in view
   * under the price, and what stands beside a saved card that cannot pay for a call now (a prepaid card).
   */
  nothingNow: "Nothing is charged now. Your card is charged after the call.",
  notForNow: "cannot be used for a call now",
  /** The wait for the host's answer: the clock stands between the first two. */
  asking: (hostName: string) => `Asking ${hostName}…`,
  theyHaveBefore: "They have ",
  theyHaveAfter: " to answer. ",
  theirTimeUp: "Their time to answer is up; this request is ending. ",
  whileWaiting: (where: Where) => `Keep ${where === "app" ? "the app" : "this page"} open: when they accept, the call starts and it takes you there.`,
} as const;

/**
 * What a customer reads before asking a host who does not charge for a call now: how it goes. (A host who
 * charges has sentences of her own, `payAfterPoints` below.)
 */
export function nowPoints(input: { hostName: string; hostToo: boolean; where: Where }): Part[][] {
  const { hostName } = input;
  const points: Part[][] = [
    [`${hostName} has `, { bold: `${NOW.answerMinutes} minutes` }, " to accept. If they do not, the request ends by itself and nothing is held or charged."],
    ["When they accept, the call starts ", { bold: "at once" }, `${CAMERA_ON}. Keep ${input.where === "app" ? "the app" : "this tab"} open: it takes you to the call.`],
    ["You can cancel the request for free until it is accepted."],
  ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, " while this request waits, and during the call, nobody can book you at this time."]);
  return points;
}

// ---------------------------------------------------------------------------
// A call now with no length, paid for after the call (plans/85-call-now-pay-after.md)
// ---------------------------------------------------------------------------

/**
 * The price wherever such a call is offered (decision 2), as the customer reads it, or as the host reads it on his
 * request. Both amounts are handed in written out: "$20.00", "$1.33".
 */
export function payAfterPrice(per15: string, perMinute: string, role: "host" | "customer" = "customer"): string {
  return `${per15} per 15 minutes (${perMinute} a minute). ${role === "host" ? "The customer pays" : "You pay"} for the minutes you talk.`;
}

/** On the host's page, under "Available now", in place of the sentence that asks for a length. */
export function payAfterOffer(hostName: string): string {
  return `${hostName} can take a call right away. They answer within ${NOW.answerMinutes} minutes and the call starts when they accept. There is no length to choose: the call goes on until one of you ends it.`;
}

/**
 * His waiting page, or the app's wait, turns into the call by itself, camera and microphone on (plans/151, parts 2
 * and 3): he is told before he asks.
 */
const CAMERA_ON = ", with your camera and microphone on";

/** What a customer reads before asking for such a call: how it goes, and everything about the money. */
export function payAfterPoints(input: { hostName: string; per15: string; perMinute: string; hostToo: boolean; where: Where }): Part[][] {
  const { hostName } = input;
  const points: Part[][] = [
    [`${hostName} has `, { bold: `${NOW.answerMinutes} minutes` }, " to accept. If they do not, the request ends by itself and nothing is charged."],
    ["When they accept, the call starts ", { bold: "at once" }, `${CAMERA_ON}. Keep ${input.where === "app" ? "the app" : "this tab"} open: it takes you to the call.`],
    // (No free minute after her yes any more, plans/151: the call has started then, as on a phone. What he pays for is said below: the time both are in it.)
    ["You can cancel the request for free until it is accepted. After that you can end the call at any time."],
    [
      { bold: "There is no length to choose." },
      ` The call goes on until one of you ends it or leaves it, for up to ${PAY_AFTER.longestMinutes / 60} hours. If ${hostName} or you have a booked call coming up, this call ends ${PAY_AFTER.gapMinutes} minutes before it, and the call screen says so from the start.`,
    ],
  ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, " while this request waits, and during the call, nobody can book you at this time."]);
  points.push(
    [{ bold: "Nothing is charged now," }, ` and nothing when ${hostName} accepts. Your card is saved and checked. A prepaid card cannot be used for a call now.`],
    [`You pay ${input.per15} per 15 minutes (${input.perMinute} a minute) for the time `, { bold: `you and ${hostName} were both in the call` }, ". Time only one of you was in is not charged."],
    [
      `Your bank is asked during the call: for the first ${PAY_AFTER.firstMinutes} minutes shortly before they are over (for the first ${PAY_AFTER.knownFirstMinutes} minutes with a known card: section 4a.5 of the Payment Terms), and then for each further hour shortly before it is over. Your bank may show a whole part as pending for about a day. What is charged, after the call, is only the minutes you talked.`,
    ],
    [{ bold: "If your bank says no," }, ` the call ends when the part it is in is over, about 2 minutes later. You then owe for the minutes you talked, and until that is paid you cannot ask for or book a new call.`],
  );
  return points;
}

/**
 * The first part of the call, as both card wordings say it since "2026-12-pay-after-d" (plans/152, part 3): 75
 * minutes for a known card (src/lib/booking/known-card.ts; the Payment Terms, section 4a.5, say which card that is).
 */
const FIRST_PART = `the first ${PAY_AFTER.firstMinutes} minutes, or the first ${PAY_AFTER.knownFirstMinutes} minutes with a known card (section 4a.5 of the Payment Terms)`;

/**
 * What stands under "Card terms" in the website's box (plans/151-call-now-starts-at-accept.md, part 5): there is
 * no tick box, and pressing "Call now" is the agreement. `card`: one typed now (`"new"`), or a saved card by its
 * name ("Visa ending 4242"). Part of the wording `PAY_AFTER_CARD_VERSION` names (rules.ts): change that version
 * when these words change.
 */
export function payAfterCardTermsMore(per15: string, perMinute: string, card: "new" | { label: string }): string {
  const price = `${perMinute} a minute (${per15} per 15 minutes) for the time you and the host are both in the call`;
  const allow =
    card === "new"
      ? `By pressing "${NOW_WORDS.callNow}" you allow ${APP_NAME} to save this card for your future calls and to charge it ${price}.`
      : `By pressing "${NOW_WORDS.callNow}" you allow ${APP_NAME} to charge your ${card.label} ${price}.`;
  return `${allow} Nothing is held on it when you ask or when the host accepts. The call has no fixed length. During the call your bank is asked, without asking you again, to hold the price of each part of the call (${FIRST_PART}, then each further hour). After the call your card is charged for the time you were both in it, also for a part your bank was not asked about during the call. If a payment does not go through, you owe that amount, and you cannot ask for or book a new call until it is paid. You can remove the card at any time under "Your cards" in your account. Where you have a 14-day right to cancel (United Kingdom and Europe), you ask for this call to take place right away, also within those 14 days, and know that the right ends once the call has taken place.`;
}

/**
 * The same agreement as a phone app with a tick box shows it, until the apps have the box of part 5: the words
 * beside the box a customer ticks there. What that screen shows must be true, and a card typed there is saved too;
 * `full`: unless the account already has all the cards it can keep, and the card is then one of this call only.
 * Part of the wording `PAY_AFTER_CARD_VERSION` names.
 */
export function payAfterCardTickWords(per15: string, perMinute: string, full = false): string {
  const kept = full
    ? `I agree that ${APP_NAME} keeps my card for this call, and removes it once the call is over and my bank has been asked for all of it (my account already has all the cards it can keep).`
    : `I allow ${APP_NAME} to save this card for my future calls. I can remove it at any time under "Your cards" in my account.`;
  return `${kept} Nothing is held on it when I ask or when the host accepts. The call has no fixed length and costs ${per15} per 15 minutes (${perMinute} a minute) for the time we were both in it. I allow ${APP_NAME} to ask my bank during the call to hold the price of each part of the call (${FIRST_PART}, then each further hour), and to charge my card after the call for the time we were both in it, also for a part my bank was not asked about during the call. If a payment does not go through, I owe that amount, and I cannot ask for or book a new call until it is paid. Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I ask for this call to take place right away, also within those 14 days, and I understand that the right ends once the call has taken place.`;
}

/** How a request that ended at its card is said in the box, from the reason written on it ("a prepaid card cannot…"): a whole sentence. */
export const PREPAID_IN_BOX = "A prepaid card cannot be used for a call now. Use a credit or debit card.";

export function endedInBox(reason: string | null): string {
  // The prepaid refusal is a long sentence where it is kept (it is also read in a message); in the box, under the
  // card that was just typed, the short one is enough.
  if (reason?.startsWith("a prepaid card cannot be used for a call now")) return PREPAID_IN_BOX;
  const words = (reason ?? "").trim().replace(/\.$/, "");
  return words ? `${words[0].toUpperCase()}${words.slice(1)}.` : "Your request could not be sent. Please try again.";
}

/** A countdown as the pages write it: "1:05". */
export function clockOf(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
