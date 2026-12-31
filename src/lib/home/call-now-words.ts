/**
 * What a customer reads when they call a host who is available now, on the website and in the phone apps
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2j): the button "Call now" and the price under
 * "Available now" on her page, the box the button opens, the points under "Full details", the wait while it rings
 * for her, "… is not available right now", and what the box says when a press did not go through.
 *
 * NOT here: the sentences about the card that a person agrees to by pressing the button. Those are an area of
 * their own (./now-card-terms-words.ts), so that a round of translating can leave them out; each is said once,
 * there, and joined on where this area's sentences stand beside it. Nor what the server
 * refuses with (src/lib/booking/now-refusal-words.ts), nor the heading "Available now" and the word "Length",
 * which are her page's (./host-words.ts), nor the box's fold lines and its card's labels, which are the request
 * box's (./booking-words.ts).
 *
 * The HOST's side of "Available now" (her slide, the ring on her screen, "Accept") is not moved yet: it is
 * English in src/lib/booking/now-words.ts until part 3 of the plan.
 *
 * Sentences only. The functions that pick and fill one are in src/lib/booking/now-words.ts.
 *
 * In this folder, importing nothing, like the other words files the phone app can read.
 */
export const CALL_NOW_WORDS = {
  // On her page, under "Available now".
  /** The one button, on her page and in the box it opens. */
  callNow: "Call now",
  /**
   * The price of a call that has no length (plans/85, decision 2), as the CUSTOMER reads it: by the minute only
   * (the founder, 30 December 2026; plans/194, part 5: such a call has no length to name). `perMinute`: "$1.67". What
   * the customer reads after it, "You pay for the minutes you talk.", is a sentence of the card terms
   * (./now-card-terms-words.ts).
   */
  price: "{perMinute} a minute.",
  /** The same as the HOST reads it on such a request: her price per hour, as everywhere on her screens. `perHour`: "$100.00". */
  priceHost: "{perHour} per hour.",
  /** After the price, as the HOST reads it on such a request. */
  customerPays: "The customer pays for the minutes you talk.",
  /** Under "Available now" in a copy of the phone apps from before 19 December 2026, in place of the sentence that asks for a length. */
  offer: "{host} can take a call right away. They answer within {minutes, plural, one {# minute} other {# minutes}} and the call starts when they accept. There is no length to choose: the call goes on until one of you ends it.",
  /** In the box's place: she switched "Available now" off, or took someone else's call, a moment before the press. */
  gone: "{host} is not available right now",
  /** Under it in the phone apps: the way back to her page. */
  goneBack: "Back to their page",

  // The screen of a phone app that still has a box to tick.
  title: "Call {host} now",
  pointsTitle: "How a call now works",
  /** Its button, for a call that costs something and for one that does not. */
  saveCardAndAsk: "Save my card and ask now",
  askNow: "Ask now",

  /** Beside a saved card that cannot pay for a call now (a prepaid card), after the card's name. */
  notForNow: "cannot be used for a call now",

  /**
   * The points under "Full details", each one whole sentence. "<b>…</b>": words to stress. What they say about
   * the money of a call that costs something is in ./now-card-terms-words.ts.
   */
  points: {
    /** A host who does not charge: nothing is held either. */
    acceptNoCharge: "{host} has <b>{minutes, plural, one {# minute} other {# minutes}}</b> to accept. If they do not, the request ends by itself and nothing is held or charged.",
    accept: "{host} has <b>{minutes, plural, one {# minute} other {# minutes}}</b> to accept. If they do not, the request ends by itself and nothing is charged.",
    /** The website's box, which stands in a tab of the browser. */
    startsTab: "When they accept, the call starts <b>at once</b>, with your camera and microphone on. Keep this tab open: it takes you to the call.",
    /** The same in the phone apps, which have no tab. */
    startsApp: "When they accept, the call starts <b>at once</b>, with your camera and microphone on. Keep the app open: it takes you to the call.",
    cancel: "You can cancel the request for free until it is accepted.",
    /** For a call with no length: it can be ended at any time. */
    cancelThenEnd: "You can cancel the request for free until it is accepted. After that you can end the call at any time.",
    noLength: "<b>There is no length to choose.</b> The call goes on until one of you ends it or leaves it, for up to {hours, plural, one {# hour} other {# hours}}. If {host} or you have a booked call coming up, this call ends {gap, plural, one {# minute} other {# minutes}} before it, and the call screen says so from the start.",
    /** For someone who is a host too. */
    hostToo: "<b>You are a host too:</b> while this request waits, and during the call, nobody can book you at this time.",
  },

  // The wait while it rings for her: no sentence but these (the founder, 19 December 2026).
  asking: "Asking {host}…",
  /** `{clock}`: the time she still has, counted down in digits: "1:59". */
  theyHave: "They have {clock} to answer.",
  theirTimeUp: "Their time to answer is up; this request is ending.",
  /** After either of the two above: the website's page, and the phone apps. */
  keepPageOpen: "Keep this page open: when they accept, the call starts and it takes you there.",
  keepAppOpen: "Keep the app open: when they accept, the call starts and it takes you there.",
  /** How two of the sentences here follow one another in one line: what stands so far, then the next sentence. */
  row: "{before} {next}",

  // In the box, when a press did not go through.
  /** A request that ended at its card because the card is a prepaid one: after the card terms' own sentence that such a card cannot be used. */
  otherCard: "Use a credit or debit card.",
  /** A request that ended at its card, and nothing says why. */
  notSent: "Your request could not be sent. Please try again.",
  /** It could not be told whether a request was made: the same press may be tried again. */
  unsure: "Something went wrong, and we could not tell whether your request was sent. Please try again.",
} as const;

export type CallNowWords = typeof CALL_NOW_WORDS;
