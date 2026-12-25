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
 *
 * The frame around the list is said in the asker's language (plans/171, part 4, piece 4e: the area "messages"; "Open"
 * is the home page's word). A message itself was written once, when it was sent, and is sent as it was written.
 */
import "server-only";
import { hostNotesFor, type ShownHostNote } from "@/lib/booking/host-notes";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { fromAppSaid, latestSaid, storedSaid } from "@/lib/home/messages-words";
import { appMessagesOf, appUnreadCount, markShownInApp, MESSAGES_SHOWN } from "@/lib/messages/messages";
import { words } from "@/words/areas";
import { wayFor } from "./connect-message-rules";
import type { AppConnectMessages, AppHostNote } from "./types";

/**
 * A host's note as the apps are handed it: the line, and "Report" with the request it opens the report form of.
 * "Report" stands once, under a host's video (the area "videos"), and is said in the asker's language
 * (plans/171, part 4, piece 4g).
 */
export function appHostNote(note: ShownHostNote, language: Language = ENGLISH): AppHostNote {
  return { words: note.words, report: { label: words(language, "videos").report, booking: note.bookingId } };
}

/** The list, newest first. It only reads: the app says what it showed (`shownFor`). `language`: the asker's (`AppRequest.language`). */
export async function connectMessagesFor(person: { id: string }, language: Language = ENGLISH): Promise<AppConnectMessages> {
  const said = words(language, "messages");
  const messages = await appMessagesOf(person.id);
  // A host's own words with a "no", with proposed times or with an invitation (plans/155): under the message, as hers.
  const notes = await hostNotesFor(person.id, messages, language);
  return {
    title: fromAppSaid(said, language),
    none: messages.length === 0 ? said.noMessages : null,
    list: messages.map((message) => {
      const to = wayFor(message.path, message.key);
      const note = notes.get(message.id);
      // (The subject and the words of a message from the app: as they were written when it was sent, in the language of
      // that moment: plans/171, part 5, written once and kept as written.
      // Only what the app put in place of a removed message is looked up, and said in the asker's language.)
      return { id: message.id, subject: storedSaid(said, message.subject), words: storedSaid(said, message.body), at: message.createdAt.toISOString(), new: message.readAt ? null : said.isNew, open: to ? { label: words(language, "home").open, to } : null, ...(note ? { note: appHostNote(note, language) } : {}) };
    }),
    latest: messages.length === MESSAGES_SHOWN ? latestSaid(said, MESSAGES_SHOWN, language) : null,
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
