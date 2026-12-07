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

type Where = "website" | "app";

export const NOW_WORDS = {
  // --- The host's side ---
  title: "Available now",
  intro: `For calls right away, outside your calendar. People on your page see "Available now" and can ask for a call that starts a minute after you accept. You have ${NOW.answerMinutes} minutes to answer each request. You are charged nothing; the customer pays for the time you are both in the call.`,
  /** In place of the switch, for a host who cannot be booked at all yet, or cannot be paid yet. */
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
      ? "Keep the Connect app open and in front: you are available only while it is. Leaving the app or locking the phone switches this off at once."
      : "You stay available as you move around Connect in this tab. Closing the tab switches it off, and so does leaving it hidden behind other tabs for a few minutes.",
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
  stale: "Connect has not heard from this tab for a while. Check your internet connection: you may no longer be shown as available.",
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
  acceptHint: "Accepting starts the call in about a minute and takes you to it.",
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
   * The website's box of people asking (plans/89-available-now-everywhere.md, decision 10): the button that puts it
   * aside without answering, the line beside it, the button in the top bar that brings it back, and what the tab's
   * title starts with while someone is asking.
   */
  aside: "Not now",
  asideHint: "“Not now” stops the ringing and answers nothing: the time to answer goes on.",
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
  payAfterHost: `A call now is paid for after the call. The customer's card is checked shortly before the first ${PAY_AFTER.firstMinutes} minutes are over, and then shortly before each further hour is over. If a check fails, the call ends and you are not paid for the part of the call that check was for, unless the customer pays afterwards; until they pay, they cannot ask for or book a new call. So the most you can lose is about an hour.`,
  payAfterHostFee: `Each of these checks is a payment of its own, and the fixed card fee is taken from your share for every payment, as it is for time added to a booked call. A call of up to ${PAY_AFTER.firstMinutes} minutes is one payment, a call of up to ${PAY_AFTER.firstMinutes + PAY_AFTER.moreMinutes} minutes is two, and each further hour is one more.`,
  /** The one button under "Available now" on her page, where such a call is offered. */
  callNow: "Call now",
  /** One waiting request for such a call, in the host's list: it has no length and no total. `per15`: "$20.00". */
  payAfterRequest: (per15: string) => `no fixed length, ${per15} per 15 minutes`,

  // --- The customer's side ---
  goneTitle: (hostName: string) => `${hostName} is not available right now`,
  goneBack: "Back to their page",
  callTitle: (hostName: string) => `Call ${hostName} now`,
  pointsTitle: "How a call now works",
  button: (paid: boolean) => (paid ? "Save my card and ask now" : "Ask now"),
  /** The wait for the host's answer: the clock stands between the first two. */
  asking: (hostName: string) => `Asking ${hostName}…`,
  theyHaveBefore: "They have ",
  theyHaveAfter: " to answer. ",
  theirTimeUp: "Their time to answer is up; this request is ending. ",
  whileWaiting: (where: Where) => `Keep ${where === "app" ? "the app" : "this page"} open: when they accept, it takes you to the call, which starts about a minute later.`,
} as const;

/**
 * What a customer reads before asking for a call now: how it goes, and, for a paid call, everything about the
 * money. `total`: the most the call can cost, written out ("$40.00"); null for a free call.
 */
export function nowPoints(input: { hostName: string; total: string | null; hostToo: boolean; where: Where }): Part[][] {
  const { hostName, total } = input;
  const points: Part[][] = [
    [`${hostName} has `, { bold: `${NOW.answerMinutes} minutes` }, " to accept. If they do not, the request ends by itself and nothing is held or charged."],
    ["When they accept, the call starts ", { bold: "about a minute later" }, `. Keep ${input.where === "app" ? "the app" : "this tab"} open: it takes you to the call.`],
    ["You can take the request back for free until it is accepted, and cancel for free until the call starts."],
  ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, " while this request waits, and during the call, nobody can book you at this time."]);
  if (total !== null) {
    points.push(
      [{ bold: "Nothing is held or charged now." }, ` When ${hostName} accepts, ${total} is held on your card right away. If your bank wants you to approve it, you do that on the call's page.`],
      ["After the call you are charged for the time ", { bold: `you and ${hostName} were both in the call` }, `, never more than ${total}. Time only one of you was in is not charged.`],
    );
  }
  return points;
}

/** The words beside the box a customer must tick before a paid request for a call now is sent. `total`: the most the call can cost, written out. */
export function nowCardTermsWords(total: string): string {
  return `I agree that Connect keeps my card for this call, holds up to ${total} on it when the host accepts, and charges it after the call for the time we were both in it. If I ask for more time during the call, the price of that extra time is held on the same card and charged in the same way. The card is removed once the call is over. Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I ask for this call to take place as booked, also within those 14 days, and I understand that the right ends once the call has taken place.`;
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
  return `${hostName} can take a call right away. They answer within ${NOW.answerMinutes} minutes and the call starts a minute after they accept. There is no length to choose: the call goes on until one of you ends it.`;
}

/** What a customer reads before asking for such a call: how it goes, and everything about the money. */
export function payAfterPoints(input: { hostName: string; per15: string; perMinute: string; hostToo: boolean; where: Where }): Part[][] {
  const { hostName } = input;
  const points: Part[][] = [
    [`${hostName} has `, { bold: `${NOW.answerMinutes} minutes` }, " to accept. If they do not, the request ends by itself and nothing is charged."],
    ["When they accept, the call starts ", { bold: "about a minute later" }, `. Keep ${input.where === "app" ? "the app" : "this tab"} open: it takes you to the call.`],
    ["You can take the request back for free until it is accepted, and cancel for free until the call starts."],
    [
      { bold: "There is no length to choose." },
      ` The call goes on until one of you ends it, for ${PAY_AFTER.longestMinutes / 60} hours at most. If ${hostName} or you have a booked call coming up, this call ends ${PAY_AFTER.gapMinutes} minutes before it, and the call screen says so from the start.`,
    ],
  ];
  if (input.hostToo) points.push([{ bold: "You are a host too:" }, " while this request waits, and during the call, nobody can book you at this time."]);
  points.push(
    [{ bold: "Nothing is held or charged now," }, ` and nothing when ${hostName} accepts. Your card is saved and checked. A prepaid card cannot be used for a call now.`],
    [`You pay ${input.per15} per 15 minutes (${input.perMinute} a minute) for the time `, { bold: `you and ${hostName} were both in the call` }, ". Time only one of you was in is not charged."],
    [
      `Your bank is asked during the call: for the first ${PAY_AFTER.firstMinutes} minutes shortly before they are over, and then for each further hour shortly before it is over. Your bank may show a whole part as pending for about a day. What is charged, after the call, is only the minutes you talked.`,
    ],
    [{ bold: "If your bank says no," }, ` the call ends when the part it is in is over, about 2 minutes later. You then owe for the minutes you talked, and until that is paid you cannot ask for or book a new call.`],
  );
  return points;
}

/**
 * The words beside the box a customer must tick before a request for such a call is sent. Their version is
 * `PAY_AFTER_CARD_VERSION` (rules.ts): change it when these words change.
 */
export function payAfterCardTermsWords(per15: string, perMinute: string): string {
  return `I agree that Connect keeps my card for this call. Nothing is held on it when I ask or when the host accepts. The call has no fixed length and costs ${per15} per 15 minutes (${perMinute} a minute) for the time we were both in it. I allow Connect to ask my bank during the call to hold the price of each part of the call (the first ${PAY_AFTER.firstMinutes} minutes, then each further hour), and to charge my card after the call for the time we were both in it, also for a part my bank was not asked about during the call. If a payment does not go through, I owe that amount, and I cannot ask for or book a new call until it is paid. The card is removed once the call is over and my bank has been asked for all of it. Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I ask for this call to take place right away, also within those 14 days, and I understand that the right ends once the call has taken place.`;
}

/** A countdown as the pages write it: "1:05". */
export function clockOf(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
