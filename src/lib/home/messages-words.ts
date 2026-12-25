/**
 * The sentences of messages between two people: the Messages page with its two lists, and the page of one
 * conversation (plans/49-messaging.md), as an area: "messages"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4e). One place for the website's pages, for the
 * door that answers the phone apps (plans/45-phone-apps/17b-messages-between-two-people.md) and for the apps' own
 * screens, so the three cannot drift apart.
 *
 * Not here, because a sentence stands once. The page's title "Messages" is the top bar's word (the area "frame").
 * "Message" and "Message Sam", the way into a conversation and the label over its box, are the words of the box
 * "Follow up" (the area "home-host", `message` and `messageTo`). "Send" and "Me" are the chat's in a call's room
 * (the area "room", `chatSend` and `chatYou`), "Sending…" a form's while it is sent (the area "sign-in"), "Open"
 * the way to a call or a request (the area "home"), and "More" for the three dots the page after a call's (the
 * area "after-call") and, in the apps, a post's (the area "feed"). Why a person cannot write, and what a message
 * that was not sent is answered with, are the area "messages-refusals" (src/lib/conversations/refusal-words.ts);
 * the one sentence about a message the word filter held back is the area "messages-terms".
 *
 * What a person wrote is never among these: a message is shown as it was written. What the app itself wrote to a
 * person (the list "From Creator Blvd") is written once, when it is sent, and is not here either.
 *
 * Sentences only; the functions that fill them stand below the list. `{name}`: the other person, as the reader
 * knows them. `{app}`: the app's name.
 *
 * In this folder, importing only from it, because the phone app reads it too (mobile/metro.config.js).
 */
import { APP_NAME } from "./app-name";
import { sentenceLanguage } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { nameIn, type NameIn } from "./person-words";
import { say } from "./say";

/**
 * What the database keeps in place of a message from the app to somebody else that was about a person whose
 * account was removed, as its heading and as its text (src/lib/profiles/wiping.ts writes it and finds it again by
 * it). It is kept in English and never changes; where it is shown, `storedSaid` says the sentence `removed` of
 * this area for it.
 */
export const MESSAGE_REMOVED = "This message was removed.";

export const MESSAGES_WORDS = {
  // The Messages page: the heading of the list of conversations, the mark on one with something new, and the
  // frame around what the app itself wrote to the person.
  conversationsTitle: "Conversations",
  isNew: "New",
  fromApp: "From {app}",
  noMessages: "You have no messages.",
  /** Under a list that is full. `n`: how many it holds. */
  latest: "These are your latest {n, plural, one {# message} other {# messages}}.",
  /** Beside the entry "From Creator Blvd" on the apps' place "Messages": how many of them are new. */
  newOnes: "{count, plural, one {# new} other {# new}}",
  /** In place of a message from the app that was removed with a deleted account: the heading and the text of what the database keeps as `MESSAGE_REMOVED`. */
  removed: "This message was removed.",

  // The page of one conversation.
  /** The browser's tab. The page's own heading is the other person's name. */
  tab: "Conversation",
  /** The way back to the Messages page. */
  allMessages: "All messages",
  showEarlier: "Show earlier messages",
  backToLatest: "These are older messages. Back to the latest",
  noMessagesYet: "No messages yet.",
  noneRemain: "No messages remain. Messages are deleted 12 months after they were sent.",
  /** The answer never came: the message may or may not have been saved. */
  notConfirmed: "We could not confirm that this was sent. Press Send again: it will not be sent twice.",
  /** Above words that stay in the box of a conversation that has closed. */
  notSentCopy: "What you wrote was not sent. You can still copy it.",
  /** The customer's switch for one host, behind the three dots. */
  mute: "Stop messages from {name} between calls",
  unmute: "Allow messages from {name} again",
  /** What the customer's switch answers. */
  muted: "Done. They can write to you only around a call you booked with them.",
  unmuted: "Done. They can write to you again.",
  /** The ordinary way to book her, under the conversation. */
  bookATime: "Book a time with {name}",
  /** The button in the place of the box, for a customer whose seven days are over. */
  bookToWrite: "Book a call to write to {name} again",
  /** In place of a name that cannot be read at all, inside a sentence and as the page's heading. */
  nobody: "this person",

  /**
   * What only the phone apps say (plans/45-phone-apps/17b-messages-between-two-people.md). The first four are sent
   * by the door with the list and with a conversation; the rest the app says by itself, with nothing from the
   * server to show, or for a screen reader.
   */
  app: {
    noConversations: "You have no conversations yet. You can write to someone from a call you have with them.",
    /** Beside what is on the screen when the server could not be asked again. */
    mayBeOld: "This may be out of date. {app} cannot be reached right now.",
    /** A person's own switch for alerts about new messages. */
    alerts: "Tell me about new messages on my phone",
    /** `{address}`: the email address for help. */
    reach: "To reach {app}, write to {address}.",
    /** Under "Not found", for an address that names no conversation of this person. */
    notYours: "There is no conversation here, or it is not yours.",
    /** What a screen reader says for the small "Report" beside a message of the other person. */
    reportThis: "Report this message",
    /** What a screen reader says for one conversation in the list. `{new}`: the mark "New", as the server sent it. */
    row: "{name}. Open this conversation.",
    rowNew: "{name}, {new}. Open this conversation.",
    /** The same for the entry "From Creator Blvd". `{label}`: the entry's name; `{new}`: "3 new". */
    fromRow: "{label}. Open these messages.",
    fromRowNew: "{label}, {new}. Open these messages.",
  },
} as const;
export type MessagesWords = typeof MESSAGES_WORDS;

/** "From Creator Blvd": the heading over what the app itself wrote to the person, and the entry's name in the apps. */
export function fromAppSaid(said: Pick<MessagesWords, "fromApp">, language: string): string {
  return say(said.fromApp, { app: APP_NAME }, language);
}

/** "These are your latest 50 messages." */
export function latestSaid(said: Pick<MessagesWords, "latest">, shown: number, language: string): string {
  return say(said.latest, { n: shown }, language);
}

/** "3 new", beside the entry "From Creator Blvd". */
export function newOnesSaid(said: Pick<MessagesWords, "newOnes">, count: number, language: string): string {
  return say(said.newOnes, { count }, language);
}

/**
 * A heading or a text of a message from the app as it is shown. What the app itself put in place of a removed
 * message (`MESSAGE_REMOVED`, to the letter) is said in the reader's language; every other text is shown as it is
 * stored, untouched.
 */
export function storedSaid(said: Pick<MessagesWords, "removed">, text: string): string {
  return text === MESSAGE_REMOVED ? said.removed : text;
}

/**
 * What a screen reader says for one row of the apps' list: a conversation by the other person's name, or the entry
 * "From Creator Blvd". `isNew`: the row's mark as the server sent it and the screen shows it ("New", "3 new"), or
 * null. `count`: for the entry, how many are new, where the server said so.
 *
 * The mark and the entry's name stand INSIDE the sentence here, so they follow it: while the sentence still waits
 * in English for its translation they are said in English too, from this area's own English, and nobody hears
 * "Hana, Neu. Open this conversation.". A server from before sends no count: its "3 new" is then said as it came.
 */
export function rowSaid(said: MessagesWords, row: { name: string } | { label: string; count?: number | null }, isNew: string | null, language: Language): string {
  // Whether a sentence waits in English while the reader's language is another one: what goes into it is English then.
  const waits = (name: "rowNew" | "fromRow" | "fromRowNew") => sentenceLanguage(said.app[name], MESSAGES_WORDS.app[name], language) !== language;
  if ("name" in row) return isNew ? say(said.app.rowNew, { name: row.name, new: waits("rowNew") ? MESSAGES_WORDS.isNew : isNew }, language) : say(said.app.row, { name: row.name }, language);
  const label = (name: "fromRow" | "fromRowNew") => (waits(name) ? fromAppSaid(MESSAGES_WORDS, ENGLISH) : row.label);
  if (!isNew) return say(said.app.fromRow, { label: label("fromRow") }, language);
  return say(said.app.fromRowNew, { label: label("fromRowNew"), new: waits("fromRowNew") && typeof row.count === "number" ? newOnesSaid(MESSAGES_WORDS, row.count, ENGLISH) : isNew }, language);
}

/**
 * One of the page's sentences that name the other person, filled: the customer's switch ("Stop messages from Sam
 * between calls", "Allow messages from Sam again") and the two ways to a booking. Someone without a name is
 * handed in as a function and called in the sentence's own language (`NameIn`, ./person-words.ts).
 */
export function namedSaid(said: MessagesWords, sentence: "mute" | "unmute" | "bookATime" | "bookToWrite", name: NameIn, language: Language): string {
  return say(said[sentence], { name: nameIn(name, said[sentence], MESSAGES_WORDS[sentence], language) }, language);
}

/**
 * What the box for writing says, handed over whole: the website's box runs in the browser, which holds no
 * translations, so the page that draws it hands this over.
 */
export type ComposerSaid = { label: string; kept: string; send: string; sending: string; notConfirmed: string };

/**
 * `shared`: the sentences that stand in other areas, in the reader's language: "Message Sam", filled in (the area
 * "home-host"), "Send" (the area "room") and "Sending…" (the area "sign-in").
 */
export function composerSaid(said: Pick<MessagesWords, "notSentCopy" | "notConfirmed">, shared: { label: string; send: string; sending: string }): ComposerSaid {
  return { label: shared.label, kept: said.notSentCopy, send: shared.send, sending: shared.sending, notConfirmed: said.notConfirmed };
}
