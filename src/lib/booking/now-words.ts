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
import { NOW } from "./now-rules";

type Where = "website" | "app";

export const NOW_WORDS = {
  // --- The host's side ---
  title: "Available now",
  intro: `For calls right away, outside your calendar. People on your page see "Available now" and can ask for a call that starts a minute after you accept. You have ${NOW.answerMinutes} minutes to answer each request. You are charged nothing; the customer pays for the time you are both in the call.`,
  /** In place of the switch, for a host who cannot be booked at all yet, or cannot be paid yet. */
  notApproved: "To be available now, your profile must be approved and your calendar set up (at least one call length and some hours).",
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
      : "Keep this page open and in view: closing or leaving it switches this off at once, and so does leaving it hidden behind other tabs for a few minutes.",
  /** The same line while the period that runs was started somewhere else (decision 2): this place only shows it. */
  elsewhere: (where: Where) =>
    where === "app"
      ? "You switched this on somewhere else: in a browser, or on another phone. Only that place keeps it going. This screen shows it, and you can switch it off here."
      : "You switched this on somewhere else: in another tab, or on your phone. Only that place keeps it going. This page shows it, and you can switch it off here.",
  /** What the slide is called, for a screen reader: it has no words of its own beside it. */
  slide: "Available now",
  offHeading: "You are not available right now",
  offWords: 'Slide this on when you can take a call right away. Your page then shows "Available now".',
  /**
   * Said when this place's own period has ended without the host sliding it off here (plans/84-available-now-slide.md,
   * decision 4): one sentence that names the ways it happens.
   */
  lapsed: (where: Where) =>
    where === "app"
      ? "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when you leave the app, when the connection drops, and when you switch it off somewhere else. You can slide it on again."
      : "Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when the connection drops, when this page stays hidden for a few minutes, and when you switch it off somewhere else. You can slide it on again.",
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
  /** For the phone app, when a request arrives while another screen is in front. It names nobody. */
  arrived: { title: "A request for a call now", words: `Someone is asking for a call right now. You have ${NOW.answerMinutes} minutes to answer.`, open: "Show it", later: "Later" },
  notFound: "Request not found.",
  wrong: "Something went wrong. Nothing was changed. Please try again.",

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

/** A countdown as the pages write it: "1:05". */
export function clockOf(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
