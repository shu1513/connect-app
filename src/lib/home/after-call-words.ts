/**
 * The sentences of the one page after a call (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2n;
 * plans/153-after-a-call-less-to-read.md, plans/157-next-call-first.md): the stars, "Next call with …", the follow
 * box, how the call ended, and where its record stands. The website and the phone apps say them alike, to each
 * of the call's two people in their own language.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/call-page/after-call.ts.
 *
 * Not here, on purpose: what the same page says elsewhere already ("5 stars" and "Details" are the area "call";
 * "Follow", "Following" and "Unfollow" the area "host-page"; "No fixed length" the small words; a call's minutes
 * the area "home"); the one line about the money and the receipts (piece 2o); the link that opens the thank-you
 * box, which the phone apps must not get (the area "tip", piece 2p); "Report" and "Block", the refund request,
 * member time (part 4); what only a host reads: her notes, her invitation, her pay (part 3); the founder's own
 * view of a call's record (English); and what the server refuses a rating with (the area "ended-refusals").
 *
 * "<when></when>", "<at></at>", "<start></start>", "<end></end>": a moment the reader's own device writes in its
 * own time zone.
 *
 * In this folder, importing nothing, like the other words objects. Only the server says it: the phone apps are
 * sent these sentences.
 */
export const AFTER_CALL_WORDS = {
  /** The browser tab, and the title an app from before plans/153 shows. The page's own heading is "Call with Sam Rivera". */
  title: "Call summary",
  /** The button that holds "Report" and "Block": three dots, read out as this. */
  more: "More",
  /** For the customer of a call that was paid for afterwards, while a part of it is owed: the way to the call's page, where it is paid. */
  payOwed: "Pay what I owe for this call",

  // The stars. A press on a star saves the rating.
  // Over the stars until one is pressed. It names the person, not the call: the stars count toward that person's
  // rating, and "How was your call with …?" could be read as a question about the sound and the picture.
  rateTitle: "Rate {name}",
  /** Over the stars once they are given, in the question's place; and what they are called, for someone who cannot see them. */
  rated: "You gave {name} {stars, plural, one {# star} other {# stars}}.",
  /** For a copy of the phone app that still shows a line under the stars. */
  rateHint: "{name} never sees what you gave, and you never see what they gave. You have {days, plural, one {# day} other {# days}} from the call.",
  /** Why the stars are not there: the call is not over; or, over, the two were not in it together for long enough so far. */
  rateNotYetRunning: "You can rate this call as soon as it is over.",
  rateNotYetRecord: "This call can be rated if the two of you were in it together for at least 2 minutes. That is known for certain a few minutes after its booked end.",
  /** A copy of the phone app from before plans/157 asks once more before it sends a rating, with these two answers. */
  rateSure: "Give {name} {stars, plural, one {# star} other {# stars}}?",
  rateSend: "Send rating",
  rateNo: "Not yet",
  /** A call whose time to rate has passed, and one that cannot be rated: said in the phone apps. */
  rateTooLate: "The time to rate this call is over.",
  rateNever: "This call cannot be rated: the two of you were not in it together for long enough, or its record is not clear.",
  rateSaved: "Thank you. Your rating was saved. The other person never sees what you gave.",
  rateNotSaved: "Something went wrong. Your rating was not saved. Please try again.",

  // The follow box, for the customer of the call.
  following: "You follow {name}.",
  emailWhenOnline: "Email me when {name} is available now",
  emailWhenOnlineSmall: "No more than one every {hours, plural, one {# hour} other {# hours}}. You can choose hours later.",

  // "Next call with Maya Chen": the screen a customer sees first after a call, with her calendar alone.
  nextTitle: "Next call with {host}",
  /** The name of that page on the browser's tab. */
  nextTab: "Next call",
  /** Small and grey: on to the stars without booking. */
  nextSkip: "Skip",
  /** Said on the call's page once a request made on that screen has reached her. */
  nextSent: "Your request was sent to {host}.",
  /** Over the stars, for a customer who already has a call booked with her: the day and time are a link to that call. */
  nextBooked: "My next call with {name} is on <when></when>",

  // How the call ended.
  /** A call ended with "End call now": who ended it and when. The rule its charge follows comes after it (the area "ended"). */
  endedByYou: 'You ended this call on <at></at>, with "End call now".',
  endedByOther: '{name} ended this call on <at></at>, with "End call now".',
  /** The same, where the other person's name is not known. */
  endedByHost: 'The host ended this call on <at></at>, with "End call now".',
  endedByCustomer: 'The customer ended this call on <at></at>, with "End call now".',
  /** A call ended with the earlier button: its charge was a person's to decide. */
  endedOld: 'This call was ended with "End call and report" on <at></at>. Time after that is not counted, and the charge is decided by a person.',
  /** A cancelled call: by whom and when, and whether it was after the time in which cancelling is free. `app`: the app's name. */
  cancelledByHost: "This call was cancelled by the host on <at></at>.",
  cancelledByHostLate: "This call was cancelled by the host on <at></at>, after the free cancelling period.",
  cancelledByCustomer: "This call was cancelled by the customer on <at></at>.",
  cancelledByCustomerLate: "This call was cancelled by the customer on <at></at>, after the free cancelling period.",
  cancelledByApp: "This call was cancelled by {app} on <at></at>.",
  cancelledByAppLate: "This call was cancelled by {app} on <at></at>, after the free cancelling period.",
  /** In the receipts' place, for a call with no payment at all. */
  free: "This was a free call. Nothing is charged.",

  // The booked times and the booked length. `length`: "30 minutes", or the clock "21:13" of a call that ended on a second.
  booked: "Booked <start></start> to <end></end> ({length}).",
  /** The next sentence in the same line, for a booked call that time was added to. */
  bookedAdded: "That includes {added, plural, one {# minute} other {# minutes}} added during the call.",
  /** A call now that is paid for afterwards was never booked for a length: over, and still running. */
  callNow: "A call now, from <start></start> to <end></end> ({length}).",
  callNowRuns: "A call now, started <start></start>. No fixed length.",

  // Where the call's record stands, for the call's two people.
  recordComplete: "Complete",
  recordCompleteNote: "The call is over and the record is consistent.",
  recordNotFinal: "Not final yet",
  /** Someone is still connected; or the call still runs or has only just ended. On the website, and in the phone apps, which have no refresh button. */
  recordConnectedWeb: "Someone is still connected. Totals appear once they disconnect. Refresh this page to update.",
  recordConnectedApp: "Someone is still connected. Totals appear once they disconnect. Pull this page down to update.",
  recordRunningWeb: "The call is still running or has only just ended. Refresh this page to update.",
  recordRunningApp: "The call is still running or has only just ended. Pull this page down to update.",
  recordReview: "Needs review",
  recordReviewNote: "The record is incomplete or contradicts itself, so no totals are shown.",
  /** `app`: the app's name. */
  byHand: "A person at {app} looks at records like this one by hand.",
} as const;

export type AfterCallWords = typeof AFTER_CALL_WORDS;
