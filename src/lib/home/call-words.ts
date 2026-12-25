/**
 * The sentences of one call's page before the call, and of the lists of calls
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2k): who and when, the step at which the
 * customer confirms the card, what is owed for a call that was paid for afterwards, the countdown to the room,
 * "Add to calendar", cancelling and what it costs, "Past calls" on the website and the Calls place of the phone
 * apps. The website and the apps say them alike.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/call-page/words.ts (the page, on the
 * server) and beside the screens that draw them.
 *
 * Not here, on purpose: what the same page says elsewhere already (the countdown's "in 3 days" and "Unknown"
 * are the small words; "The room is open", "I host this call", a call's minutes and "Past calls" are the area
 * "home"; "End call now" costs what the area "card-terms" says); the forms of a sentence for a call paid with
 * member time (part 4 of the plan); what only a host reads about her customer and her pay (part 3); the room
 * itself, more time, the end of a call and its results (later pieces); and what the server refuses a step
 * with, which is the area "call-refusals" (src/lib/payments/refusal-words.ts).
 *
 * Nothing is paid before a call: its price is held on the card and charged after it. So the sentences of the
 * step before a call speak of confirming the card and of a hold.
 *
 * "<b>…</b>": words to stress. "<when></when>": a moment the reader's own device writes in its own time zone.
 * An amount of money is written "$50.00" in every language.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { minutesSaid, type HomeWords } from "./home-words";
import { say } from "./say";

export const CALL_WORDS = {
  // The top of the page.
  title: "Call with {name}",
  /** The name of the page on the browser's tab. */
  tab: "Call",
  /** The way back to the home page, where a person's calls are. */
  myCalls: "My calls",
  /** From the start of the call on: the way to its results, and to the rules. */
  results: "Results",
  rules: "The rules",
  /** Under the title: when the call is, and how it is paid for (`how`: one of the three sentences below). */
  when: "<when></when> · {how}",
  /** The same for a call now that is paid for afterwards: it has no booked end. */
  callNowWhen: "Call now: <when></when> · {how}",
  /** The same, as a label over the moment (the phone app's call page). */
  callNowLabel: "Call now",
  /** How the call is paid for: by card, with the most it can cost. */
  upTo: "up to {upTo}",
  /** A call now that is paid for afterwards. No "up to": such a call has no length. `perMinute`: "$1.33". */
  perMinute: "{per15} per 15 minutes ({perMinute} a minute), for the time you are both in the call",
  /** A call that has no payment at all. */
  noPayment: "Free call",
  /** In the phone apps, over the booked time. */
  booked: "Booked",
  /** In the phone apps, the booked time: the start in bold, then the end. */
  span: "<b>{start}</b> to {end}",

  // How the call stands, in place of the countdown.
  cancelled: "This call was cancelled.",
  ended: "This call has ended.",
  /** The way to the results of a call that is over. */
  details: "See the details",
  /** The customer, more than 2 days before the start. */
  tooEarly: "You can confirm your card for this call from <when></when>.",
  tooEarlySmall: "That is 2 days before it starts.",
  /** The host, while the customer's card is not confirmed. */
  hostWaits: "Waiting for {name} to confirm their card.",
  hostWaitsSmall: "The call can only start once {price} is held on their card.",
  /** The same in the phone apps, whose page asks again by itself. */
  hostWaitsSmallApp: "The call can only start once {price} is held on their card. This page updates by itself.",
  /** For the customer, once the hold is in place and until the booked start. */
  held: "{price} is held on your card. You are charged after the call.",
  blocked: "This call cannot go ahead because its payment is no longer in place.",
  /** In the phone apps, when the call's two people may no longer act (an account closed or paused, or a block between them). It says no more than that. */
  cannotGoAhead: "This call can no longer go ahead.",
  /** In a sentence, in place of a name that is not known. */
  theHost: "the host",
  theCustomer: "the customer",
  /** The same at the start of a sentence. */
  customerFirst: "The customer",

  // The step at which the customer confirms the card.
  payTitle: "Confirm my card",
  /** Until when the card can be confirmed: said first. */
  payBy: "Confirm your card by <when></when>. After that this call is cancelled at no cost to you.",
  costs: "This call costs {per15} per 15 minutes, up to <b>{price}</b> in total.",
  heldNow: "{price} is held on your card now. Nothing is charged until after the call, and you are never charged more than that.",
  payFor: "You pay for the time the host is in the call during the booked time. <b>That includes time the host spends waiting if you are late or do not join.</b>",
  hostLate: "If the host is late, leaves early or does not show up, you do not pay for that time.",
  /** The host's rule for cancelling, as the customer reads it before the card is held. */
  cancelFreeAlways: "You can cancel for free at any time before the call starts.",
  cancelFreeUntil: "You can cancel for free until {hours, plural, one {# hour} other {# hours}} before the call starts. After that, cancelling costs the full {price}, unless the host chooses to refund you.",
  /** Where the card is typed by hand: said of the card entered here. */
  cardKept: "The card you enter here is kept for this call only: if you ask for more time during the call, the price of that time is held on it. The card is removed once the call is over.",
  /** Once the time to confirm the card is over. Not "is cancelled" outright: a card confirmed in the last seconds may not be written down yet. */
  payOver: "The time to confirm your card for this call has passed. If your card was not confirmed in time, the call is cancelled at no cost to you.",
  payButton: "Hold {price} and confirm the call",
  payBusy: "Placing the hold…",
  payNotHeld: "Your card could not be held. Please try another card.",
  /** On the website, and in the phone apps. */
  payNotConfirmedWeb: "The hold could not be confirmed yet. Please reload the page in a moment.",
  payNotConfirmedApp: "The hold could not be confirmed yet. Please try again in a moment.",
  /** In the phone apps, whose card form is a sheet that can be closed. */
  payGivenUp: "You closed the card form before the hold was placed. Nothing is held.",
  payCheckAgain: "Check again",
  payNotStarted: "The card step could not be started. Please try again.",
  payNotChecked: "Could not check your card. Please try again.",
  payOnlyCustomer: "Only the customer can pay for this call.",
  payFromMembership: "This call is paid from your membership. There is nothing to pay by card.",
  notFound: "Call not found.",
  /** While the website asks for the card form, and when it cannot reach the server. */
  loadingCard: "Loading the secure card form…",
  unreachable: "Could not reach the server. Check your internet connection and reload the page.",
  /** In place of the card form, when the saved card only waits for the cardholder's approval at the bank. `card`: "Visa ending 4242". */
  approveWhat: "Your bank wants you to approve this hold yourself. Your saved card: {card}.",
  approveButton: "Approve with my bank",
  approveOtherCard: "Use a different card",
  approveNotApproved: "Your bank did not approve the hold. Please try again, or use a different card.",
  /** In the phone apps, where the bank's approval can be closed. */
  approveGivenUp: "You closed your bank's approval before the hold was placed. Nothing is held.",

  // What is owed for a call now that was paid for afterwards and whose card payment did not go through.
  owedTitle: "You owe {amount} for this call",
  owedWhat: "Your card payment for this call did not go through. You owe <b>{amount}</b>: the time you and {host} were both in the part of the call that is not paid, at {per15} per 15 minutes.",
  owedUntil: "Until it is paid you cannot ask for or book a new call. Calls you have already booked stay as they are.",
  owedHow: "You can pay with the same card again, or with another one. As soon as the payment has gone through, you can ask for and book calls again.",
  owedButton: "Pay {amount}",
  owedBusy: "Paying…",
  owedNotPaid: "Your card could not be charged. Please try another card.",
  /** He closed the card form of what he owes. (Not "nothing is held": an earlier part of the call may well be.) */
  owedGivenUp: "You closed the card form before the payment was made. The amount is still owed.",
  owedNotConfirmedWeb: "The payment could not be confirmed yet. Please reload the page in a moment.",
  owedNotConfirmedApp: "The payment could not be confirmed yet. Please try again in a moment.",
  owedPaid: "You have paid the {amount} you owed for this call. Thank you.",
  /** For the customer in the minutes after the call, while what he owes is still being worked out. */
  owedSoon: "Your card payment for this call did not go through. What you owe is worked out within a few minutes of the call's end; you can then pay it on this page. Until it is paid you cannot ask for or book a new call.",
  /** For the host of such a call. `name`: the customer. `app`: the app's name. */
  owedForHost: "{name}'s payment of {amount} for this call did not go through. They cannot ask for or book a new call until they pay, and you are paid for it when they do. {app} does not pay it in their place.",

  // The countdown to the room.
  loading: "Loading…",
  /** More than an hour ahead: the moment the room opens. */
  opens: "Opens <when></when>",
  /** In the last hour, with a running clock: on the website, and as the heading of the phone apps. */
  opensIn: "The room opens in {clock}.",
  opensInApp: "The room opens in {clock}",
  /** In the phone apps, for a call now: it has no booked start. */
  hasStarted: "The call has started",
  /** In the phone apps: on to the call's own screen, the camera check and then the room. */
  goToCall: "Go to the call",

  // "Add to calendar", and its three choices. No sentence stands beside them.
  addToCalendar: "Add to calendar",
  calendarGoogle: "Google Calendar",
  calendarOutlook: "Outlook",
  calendarFile: "Apple Calendar or another (file)",
  /** In the phone apps, when the phone opened neither its browser sheet nor its browser. */
  calendarNotOpened: "The calendar could not be opened on this phone. Please try again.",
  /** In the button's place, for a person whose connected calendar holds the call. */
  inGoogleCalendar: "In your Google Calendar.",
  inOutlookCalendar: "In your Outlook calendar.",
  inAppleCalendar: "In your Apple Calendar.",

  // Cancelling.
  cancelButton: "Cancel this call",
  /** The two answers where cancelling asks once more. */
  cancelYes: "Cancel the call",
  cancelNo: "Keep it",
  /** What cancelling right now would mean, said above the button. */
  cancelFree: "Cancelling now is free. Nothing is charged.",
  cancelLate: "Cancelling now is past the free period: the full {price} is charged. The host may choose to refund you.",
  /** The website's form was sent without saying what its page showed. */
  cancelAskAgain: "Please read what cancelling means, and press the button again.",
  /** What is said after a call was cancelled. */
  wasCancelled: "The call was cancelled. Nothing is charged.",
  /** A hold on the card is let go right away, but the bank decides when that shows: it is not said to be gone already. */
  wasCancelledHold: "The call was cancelled. Nothing is charged, and the hold on the card is being let go.",
  wasCancelledLate: "The call was cancelled after the free period, so the booked price is charged.",
  /** When cancelling did not go through for a reason nobody can read. */
  stillConfirming: "That is still being confirmed with Stripe. Please check again in a minute.",
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",

  // A call's row in a list.
  openNow: "Open now",
  /** One word for a call that is over. */
  finished: "Finished",
  statusCancelled: "Cancelled",
  /** What a screen reader says for the arrow at the end of the row of a call that is over: "Details: Emma". */
  detailsNamed: "Details: {name}",
  /** The same in the phone apps, for a call that is over and for one still to come. */
  detailsOfCall: "Details of my call with {name}",
  openMyCall: "Open my call with {name}",

  // "Past calls" on the website.
  toHome: "← Home",
  noPast: "No past calls yet.",
  noMore: "No more calls.",
  /** The heads of the table. */
  headStarted: "Started",
  headWith: "With",
  headRole: "I was",
  headStatus: "Status",
  headPayment: "Payment",
  headRating: "My rating",
  roleHost: "Host",
  roleCustomer: "Customer",
  /** The way to rate a call that can still be rated. */
  rate: "Rate",
  /** The stars this person gave. */
  stars: "{stars, plural, one {# star} other {# stars}}",
  rowDetails: "Details",
  newer: "Newer",
  older: "Older",

  // The Calls place of the phone apps.
  comingTitle: "Coming calls",
  earlierCalls: "Earlier calls",
  laterCalls: "Later calls",
  newerCalls: "Newer calls",
  olderCalls: "Older calls",
  /** What a screen reader says for a row and for "Rate". */
  openLabel: "Call with {name}. Open this call.",
  rateLabel: "Rate my call with {name}",
  /** `stars`: "5 stars", the sentence above. */
  myRating: "My rating: {stars}",
  /** The app's page of a call that is not there. */
  notFoundTitle: "Not found",
  notHere: "There is no call here, or it is not yours.",
} as const;

export type CallWords = typeof CALL_WORDS;

/**
 * The words of a call's row that the server says for the website's lists, where the row is drawn in the browser:
 * its length ("30 minutes", or what stands in place of it for a call now that is still running), "I host this
 * call", "Open now", "Finished", and what a screen reader says for the whole row ("Open: Emma", or "Details: Emma"
 * once the call is over). `home`: the area "home", which says the minutes, the hosting and "Open: …" already.
 */
export function callRowSaid(
  words: Pick<CallWords, "openNow" | "finished" | "detailsNamed">,
  home: Pick<HomeWords, "minutes" | "hosting" | "openNamed">,
  row: { minutes: number; noLength: string | null; name: string; finished: boolean },
  language: string,
): { length: string; hosting: string; openNow: string; finished: string; label: string } {
  return {
    length: row.noLength ?? minutesSaid(home, row.minutes, language),
    hosting: home.hosting,
    openNow: words.openNow,
    finished: words.finished,
    label: say(row.finished ? words.detailsNamed : home.openNamed, { name: row.name }, language),
  };
}
