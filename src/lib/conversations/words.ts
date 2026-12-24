/**
 * The sentences of a conversation (plans/49-messaging.md). One place, so the page and the answer
 * to a form that was sent a moment too late always say the same thing.
 *
 * The phone app reads the same sentences through its door
 * (plans/45-phone-apps/17b-messages-between-two-people.md), and has a few of its own at the end
 * of this file. Nothing here is about anything but messages between two people and calls.
 */
import { CONVERSATION, type LimitProblem, type Refusal, shownRefusalFor } from "./rules";
import { APP_NAME } from "@/lib/home/app-name";

/**
 * Why this person cannot write, in words for them. `name` is the other person as this person
 * knows them. A host whom the customer blocked and one he switched off read the same sentence
 * (decision 15): the refusal itself never names the reason.
 */
export function refusalWords(why: Refusal, name: string): string {
  switch (why) {
    case "switched_off":
      return "Messages are switched off for the moment. You can still read this conversation.";
    case "you_blocked":
      return "You blocked this person.";
    case "not_taking":
      return `${name} is not taking messages right now.`;
    case "paused":
      return "Your account is paused, so you cannot write. You can still read this conversation.";
    case "page_not_public":
      return `Your page is not public right now, so you can write to ${name} only around a call.`;
    case "you_muted":
      return `You stopped messages from ${name} between calls.`;
    case "book_again":
      return `Book a call to write to ${name} again.`;
    case "closed":
      return "This conversation is closed.";
  }
}

export function limitWords(problem: LimitProblem, name: string): string {
  switch (problem) {
    case "in_a_row":
      return `You have sent ${CONVERSATION.inARow} messages in a row. You can write again when ${name} has answered.`;
    case "wakes":
      return "You have written to a lot of people today. Please try again tomorrow.";
    case "minute":
      return "That was a lot of messages in a short time. Please wait a minute.";
    case "day":
      return "You have sent a lot of messages today. Please try again tomorrow.";
  }
}

export const CONVERSATION_WORDS = {
  tooLong: `Please keep a message under ${CONVERSATION.maxChars} characters.`,
  empty: "Write something first.",
  /** The word filter found a word in the message (plans/60-message-word-filter.md). What was typed stays in the box. */
  notAllowed: `Your message was not sent. It has words that ${APP_NAME} does not allow. Please take them out and send it again.`,
  notFound: "This conversation is not there.",
  wrong: "Something went wrong. Your message was not sent. Please try again.",
  /** The way into the conversation of a pair, and the label over its box. ("Write to Sam" until 24 December 2026: under her private notes it did not say that this is the one thing Sam receives.) */
  write: (name: string) => `Message ${name}`,
  /** The same button where the person's name stands right above it ("People you have talked to"; the founder, 16 December 2026), and what a screen reader hears for it. */
  message: "Message",
  messageTo: (name: string) => `Message ${name}`,
  mute: (name: string) => `Stop messages from ${name} between calls`,
  unmute: (name: string) => `Allow messages from ${name} again`,
  /** What a screen reader hears for the three dots the switch and "Block" stand behind (21 December 2026). */
  more: "More",
  bookATime: (name: string) => `Book a time with ${name}`,
  bookToWrite: (name: string) => `Book a call to write to ${name} again`,
  /** On the conversation's page. */
  showEarlier: "Show earlier messages",
  backToLatest: "These are older messages. Back to the latest",
  noMessagesYet: "No messages yet.",
  noneRemain: "No messages remain. Messages are deleted 12 months after they were sent.",
  /** Above one's own message. */
  you: "You",
  /** The box for writing. */
  send: "Send",
  sending: "Sending…",
  /** The answer never came: the message may or may not have been saved. */
  notConfirmed: "We could not confirm that this was sent. Press Send again: it will not be sent twice.",
  /** Above words that stay in the box of a conversation that has closed. */
  notSentCopy: "What you wrote was not sent. You can still copy it.",
  /** What the customer's switch answers. */
  muted: "Done. They can write to you only around a call you booked with them.",
  unmuted: "Done. They can write to you again.",
  /** "Write to …" was refused. */
  cannotWrite: "You cannot write to this person right now.",
  /** The Messages page: its title, the heading of the list of conversations, and the mark on one with something new. */
  messagesTitle: "Messages",
  conversationsTitle: "Conversations",
  isNew: "New",
} as const;

/**
 * Said by the phone app only (plans/45-phone-apps/17b-messages-between-two-people.md). The
 * website does not read these.
 */
export const APP_CONVERSATION_WORDS = {
  noConversations: "You have no conversations yet. You can write to someone from a call you have with them.",
  /**
   * For a customer whose 7 days are over, in place of the website's "Book a call to write to … again"
   * (decision 13): the same rule in words that do not read as "pay to write".
   */
  writeAgain: (name: string) => `You can write to ${name} again around your next call.`,
  /** Beside what is on the screen when the server could not be asked again. */
  mayBeOld: `This may be out of date. ${APP_NAME} cannot be reached right now.`,
  /** A person's own switch for alerts about new messages. */
  alerts: "Tell me about new messages on my phone",
  reach: (address: string) => `To reach ${APP_NAME}, write to ${address}.`,
} as const;

/**
 * Why this person cannot write, in the phone app's words. The website's sentence for every refusal
 * but one: a customer whose 7 days are over reads `writeAgain` here. `canBook`: whether the app has
 * a way for him to book her. Without one, that one refusal reads "This conversation is closed.",
 * by the website's own rule (`shownRefusalFor`). No other refusal is changed by a missing way to
 * book, and this is only ever asked after the writing rules have refused: someone who may still
 * write is never told that the conversation is closed.
 */
export function appRefusalWords(why: Refusal, name: string, canBook: boolean, stopped: boolean): string {
  const shown = shownRefusalFor(why, canBook, stopped);
  return shown === "book_again" ? APP_CONVERSATION_WORDS.writeAgain(name) : refusalWords(shown, name);
}
