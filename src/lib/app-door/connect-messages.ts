/**
 * Connect's own messages to a person, for the phone apps (plans/142-what-waits-is-on-top.md, rule D): the list
 * "From Creator Blvd" behind the first entry of the place "Messages".
 *
 * Only the kinds that are always about a call (connect-message-rules.ts, `APP_MESSAGE_KEYS`): the apps never show
 * anything about a tip or a contribution, and a message about money can be about either. That one list decides
 * everything here: which messages are listed, how many count as new, and which can be marked as shown.
 *
 * The answer is built field by field. A message's link is a page of the website; the app gets the screen it has for
 * that page (`to`), or no button.
 */
import "server-only";
import { HOST_NOTE_WORDS } from "@/lib/booking/host-note";
import { hostNotesFor, type ShownHostNote } from "@/lib/booking/host-notes";
import { APP_NAME } from "@/lib/home/app-name";
import { CONVERSATION_WORDS } from "@/lib/conversations/words";
import { appMessagesOf, appUnreadCount, markShownInApp, MESSAGES_SHOWN } from "@/lib/messages/messages";
import { wayFor } from "./connect-message-rules";
import type { AppConnectMessages, AppHostNote } from "./types";

export const CONNECT_MESSAGES_WORDS = {
  title: `From ${APP_NAME}`,
  none: "You have no messages.",
  open: "Open",
  latest: `These are your latest ${MESSAGES_SHOWN} messages.`,
  /** Beside the entry on the place "Messages". */
  newOnes: (count: number) => `${count} new`,
} as const;

/** A host's note as the apps are handed it: the line, and "Report" with the request it opens the report form of. */
export function appHostNote(note: ShownHostNote): AppHostNote {
  return { words: note.words, report: { label: HOST_NOTE_WORDS.report, booking: note.bookingId } };
}

/** The list, newest first. It only reads: the app says what it showed (`shownFor`). */
export async function connectMessagesFor(person: { id: string }): Promise<AppConnectMessages> {
  const messages = await appMessagesOf(person.id);
  // A host's own words with a "no", with proposed times or with an invitation (plans/155): under the message, as hers.
  const notes = await hostNotesFor(person.id, messages);
  return {
    title: CONNECT_MESSAGES_WORDS.title,
    none: messages.length === 0 ? CONNECT_MESSAGES_WORDS.none : null,
    list: messages.map((message) => {
      const to = wayFor(message.path, message.key);
      const note = notes.get(message.id);
      return { id: message.id, subject: message.subject, words: message.body, at: message.createdAt.toISOString(), new: message.readAt ? null : CONVERSATION_WORDS.isNew, open: to ? { label: CONNECT_MESSAGES_WORDS.open, to } : null, ...(note ? { note: appHostNote(note) } : {}) };
    }),
    latest: messages.length === MESSAGES_SHOWN ? CONNECT_MESSAGES_WORDS.latest : null,
  };
}

/**
 * How many of them are new: the number beside the entry, and part of the number on the place "Messages". It rides
 * along with answers that worked before it existed (the list of conversations, the alerts switch, a report of what
 * was shown): if it cannot be read, it is 0, and those answers are given as before.
 */
export async function connectNewFor(person: { id: string }): Promise<number> {
  return appUnreadCount(person.id).catch((error: unknown) => {
    console.error("[app messages] Connect's new messages could not be counted", error);
    return 0;
  });
}

/** The app has shown these messages: they count as read. Only this person's own, and only the kinds the apps show. */
export async function shownFor(person: { id: string }, ids: string[]): Promise<void> {
  await markShownInApp(person.id, ids);
}
