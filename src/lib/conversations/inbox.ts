/**
 * The list on the Messages page (plans/202-messages-bubble-and-split-screen.md, rule B): one line for each of a
 * person's conversations, and one line for the app itself once it has written to them. Newest first.
 *
 * What is unread is decided by the two tests the top bar's number goes by (`topBar` in read.ts): a conversation
 * with something new for this person (`conversationsOf`), and a notice from the app with no read moment
 * (`unreadCount`). So the number on the speech bubble is the number of unread lines here.
 *
 * A line's first words come only from this person's own conversations, matched by the conversation's own id, from
 * the latest message that still exists: never from a removed one, and never from a copy kept for a report.
 */
import { desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { unreadCount } from "@/lib/messages/messages";
import { openPhotosOf, photosForHost } from "@/lib/profiles/photo";
import { conversationsOf } from "./read";
import type { Role } from "./rules";

/** The app's own line: its key in the list, and its address. */
export const APP_LINE = "app";
export const APP_LINE_PATH = "/messages?with=app";

/** How much of a message a line is handed. The line itself shows what fits. */
const WORDS_KEPT = 140;

export type InboxLine = {
  /** The conversation's id, or `APP_LINE`. */
  key: string;
  href: string;
  name: string;
  /** The other person's photo where this reader may see it; null for the app and for a first letter. */
  photoId: string | null;
  /** The first words of the latest message. */
  words: string;
  /** The reader wrote that message. */
  mine: boolean;
  at: Date;
  unread: boolean;
  app: boolean;
};

/** The words of a message as one short line. */
export function firstWords(text: string): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  const letters = Array.from(oneLine);
  return letters.length > WORDS_KEPT ? `${letters.slice(0, WORDS_KEPT).join("")}…` : oneLine;
}

/**
 * The lines of a person's conversations alone, newest first: for the website's list, and for the phone apps' own
 * (plans/202, part 2), which add the app's line themselves from the kinds of notice the apps may show. `role`: what
 * the reader is in that conversation.
 */
export async function conversationLinesFor(userId: string, nobody: string): Promise<Array<InboxLine & { role: Role }>> {
  const listed = await conversationsOf(userId, nobody);
  const ids = listed.map((one) => one.id);
  const [latest, hostPhotos, customerPhotos] = await Promise.all([
    ids.length === 0
      ? []
      : db
          .selectDistinctOn([schema.conversationMessages.conversationId], {
            conversationId: schema.conversationMessages.conversationId,
            body: schema.conversationMessages.body,
            senderId: schema.conversationMessages.senderId,
            createdAt: schema.conversationMessages.createdAt,
          })
          .from(schema.conversationMessages)
          .where(inArray(schema.conversationMessages.conversationId, ids))
          .orderBy(schema.conversationMessages.conversationId, desc(schema.conversationMessages.number)),
    // Each photo by the rule that is there for it: a host's as anyone may see it, a person's as this host is handed it.
    openPhotosOf(listed.filter((one) => one.role === "customer").map((one) => one.otherId)),
    photosForHost(
      userId,
      listed.filter((one) => one.role === "host").map((one) => one.otherId),
    ),
  ]);
  const last = new Map(latest.map((row) => [row.conversationId, row]));
  const lines = listed.map((one) => {
    const message = last.get(one.id);
    return {
      key: one.id,
      href: `/conversations/${one.id}`,
      name: one.name,
      photoId: (one.role === "customer" ? hostPhotos : customerPhotos).get(one.otherId) ?? null,
      words: message ? firstWords(message.body) : "",
      mine: message?.senderId === userId,
      // The moment of the message the line shows: the conversation's own "last message" can be of one that was removed since.
      at: message?.createdAt ?? one.lastMessageAt,
      unread: one.hasNew,
      app: false,
      role: one.role,
    };
  });
  // Newest first. (The conversations were fetched with the unread ones first, so that none of those is ever cut off.)
  return lines.sort((a, b) => b.at.getTime() - a.at.getTime());
}

/**
 * `nobody`: what someone whose name cannot be read is called (see `nameIn`). `appName`: the app's own name, for
 * its line. `stored`: how a notice's subject is said to this reader (`storedSaid`).
 */
export async function inboxFor(userId: string, said: { nobody: string; appName: string; stored: (text: string) => string }): Promise<{ lines: InboxLine[]; unread: number }> {
  const [people, [notice], unreadNotices] = await Promise.all([
    conversationLinesFor(userId, said.nobody),
    db
      .select({ subject: schema.messages.subject, createdAt: schema.messages.createdAt })
      .from(schema.messages)
      .where(eq(schema.messages.userId, userId))
      .orderBy(desc(schema.messages.createdAt), desc(schema.messages.id))
      .limit(1),
    unreadCount(userId),
  ]);
  const lines: InboxLine[] = [...people];
  if (notice) lines.push({ key: APP_LINE, href: APP_LINE_PATH, name: said.appName, photoId: null, words: firstWords(said.stored(notice.subject)), mine: false, at: notice.createdAt, unread: unreadNotices > 0, app: true });
  lines.sort((a, b) => b.at.getTime() - a.at.getTime());
  return { lines, unread: lines.filter((line) => line.unread).length };
}
