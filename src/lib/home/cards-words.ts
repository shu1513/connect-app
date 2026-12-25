/**
 * "My cards": the cards a person keeps in their account for calls (plans/121-saved-cards.md), as the website's
 * page /account/cards and the phone apps' screen say it
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2h). A card's own name ("Visa ending 4242") is
 * the area "small"; the card as the request box shows it is the area "booking".
 *
 * Sentences only. The functions that pick and fill one are in src/lib/booking/saved-card-rules.ts.
 *
 * In this folder, importing nothing, because the phone app reads it too (mobile/metro.config.js).
 */
export const CARDS_WORDS = {
  title: "My cards",
  /** The way back, over the website's page. */
  backToAccount: "← My account",
  /** One line: what the list is for, and how a card gets into it. */
  intro: "The first card is used when you ask for a call. A card is added when you type it for a call.",
  none: "No saved card.",
  /** Beside a card: its last month, as the card itself writes it ("08/29"). */
  expires: "expires {date}",
  expired: "expired {date}",
  /** Beside the card a new call uses unless another is chosen; `useFirst` is the button on every other card. */
  usedFirst: "used first",
  useFirst: "Use first",
  remove: "Remove",
  /** What a screen reader says for the website's button "Remove" of one card: "Remove Visa ending 4242". */
  removeNamed: "Remove {card}",

  // What a press is answered with.
  removed: "Card removed.",
  /** A request or a call still names the card: said once, so nobody is surprised by a charge on a card they removed. */
  removedStillNeeded: "Card removed. It is still used for the requests and calls you made with it, and is deleted after them.",
  first: "This card is now used first.",
  notFound: "That card is no longer in your account.",

  /** What only the phone apps say on their screen. */
  app: {
    /** What a screen reader says for the two buttons of one card. */
    useFirstNamed: "Use first: {card}",
    removeNamed: "Remove: {card}",
    /** No answer came back after a press: the list is read again, and this is said over it. */
    notKnown: "We could not tell whether that was done. Look at what the screen shows now before you try again.",
  },
} as const;

export type CardsWords = typeof CARDS_WORDS;
