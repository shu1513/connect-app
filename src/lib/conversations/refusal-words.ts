/**
 * Why a person cannot write in a conversation, and what a message that was not sent is answered with, as
 * sentences of an area: "messages-refusals" (plans/171-the-app-in-your-language/04-everything-else.md, piece 4e).
 * The website's page and its box, and the door for the phone apps, say them in the reader's language.
 *
 * An area of its own: the phone apps do not carry it, the server says each of these. Nothing here is thrown: the
 * sending step answers with what happened (./send.ts), and `refusalWords`, `limitWords` and `appRefusalWords`
 * (./words.ts) pick the sentence.
 *
 * Not here, because a sentence stands once: "Write something first.", for a message with nothing in it, is the
 * refusal of an empty post (the area "posts-refusals"). The sentence for a message the word filter held back is an
 * area of its own ("messages-terms", ./terms-words.ts).
 *
 * Sentences only. `{name}`: the other person, as the reader knows them.
 */
import type { LimitProblem, Refusal } from "./rules";

export const MESSAGE_REFUSALS = {
  /**
   * Why this person cannot write, under the rules' own name for each reason (./rules.ts). A host whom the customer
   * blocked and one he switched off read the same sentence (decision 15): the refusal itself never names the
   * reason. In `not_taking` the name begins the sentence.
   */
  why: {
    switched_off: "Messages are switched off for the moment. You can still read this conversation.",
    you_blocked: "You blocked this person.",
    not_taking: "{name} is not taking messages right now.",
    paused: "Your account is paused, so you cannot write. You can still read this conversation.",
    page_not_public: "Your page is not public right now, so you can write to {name} only around a call.",
    you_muted: "You stopped messages from {name} between calls.",
    book_again: "Book a call to write to {name} again.",
    closed: "This conversation is closed.",
  },
  /**
   * In the phone apps, for a customer whose 7 days are over, in place of `why.book_again` (decision 13 of
   * plans/45-phone-apps/17b-messages-between-two-people.md): the same rule in words that do not read as "pay to write".
   */
  writeAgain: "You can write to {name} again around your next call.",
  /** One more message would break a limit. `n`: how many messages in a row are allowed without an answer. */
  limit: {
    in_a_row: "You have sent {n, plural, one {# message} other {# messages}} in a row. You can write again when {name} has answered.",
    wakes: "You have written to a lot of people today. Please try again tomorrow.",
    minute: "That was a lot of messages in a short time. Please wait a minute.",
    day: "You have sent a lot of messages today. Please try again tomorrow.",
  },
  /** `max`: the most characters a message may have. (Written as a plain number: "2000", as it always was.) */
  tooLong: "Please keep a message under {max, plural, one {{max} character} other {{max} characters}}.",
  notFound: "This conversation is not there.",
  wrong: "Something went wrong. Your message was not sent. Please try again.",
  /** "Message …" was refused: the two could not write at all. */
  cannotWrite: "You cannot write to this person right now.",
  /** The sign-in ran out while someone was typing: what they typed stays in the box. */
  signedOut: "You are not signed in any more. Copy what you typed, sign in again, and then send it.",
  // (Every reason and every limit of the rules has its sentence: a new one without a sentence does not compile.)
} as const satisfies { why: Record<Refusal, string>; limit: Record<LimitProblem, string> } & Record<string, unknown>;
export type MessageRefusals = typeof MESSAGE_REFUSALS;
