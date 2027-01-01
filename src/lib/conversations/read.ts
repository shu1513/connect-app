/**
 * Reading conversations (plans/49-messaging.md): one conversation for its page, the list on
 * "Messages", the count in the top bar, and the two small things a person changes without
 * sending: what they have been shown, and the customer's switch.
 *
 * Only ever for one of the conversation's two people. Every function here takes the person and
 * checks that itself. Someone else's conversation and one that does not exist give the same
 * answer everywhere: nothing.
 */
import { and, asc, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Conversation, ConversationMessage } from "@/db/schema";
import { offerOf } from "@/lib/booking/bookings";
import type { Language } from "@/lib/home/languages";
import { MESSAGES_WORDS } from "@/lib/home/messages-words";
import type { NameIn } from "@/lib/home/person-words";
import { hostForMember } from "@/lib/membership/access";
import { words } from "@/words/areas";
import { type ConversationFacts, factsFor } from "./facts";
import { CONVERSATION, mayWrite, type Refusal, type Role, shownRefusalFor, type Verdict } from "./rules";
import { isConversationId, type SendResult } from "./send";
import { limitWords, notAllowedWords, refusalWords, tooLongWords } from "./words";

const conversations = schema.conversations;
const messages = schema.conversationMessages;

/** The most messages one page ever holds. */
export const MOST_SHOWN = 500;
/** The most conversations the list on "Messages" holds: those with something new first, then the latest. */
export const MOST_LISTED = 200;

/** The conversation, if this person is one of its two. */
export async function conversationFor(userId: string, id: string): Promise<Conversation | null> {
  if (!isConversationId(id)) return null;
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id));
  if (!row || (row.hostId !== userId && row.customerId !== userId)) return null;
  return row;
}

type Known = { ownName: string; hostName: string; handle: string | null };

/**
 * People's names, in one question. Which name is shown is chosen for each conversation
 * (`nameIn`): two people can have a conversation in each direction, and the same person is then
 * known by a different name in each.
 */
async function namesOf(ids: string[]): Promise<Map<string, Known>> {
  const known = new Map<string, Known>();
  if (ids.length === 0) return known;
  const people = await db
    .select({ id: schema.user.id, name: schema.user.name, displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle })
    .from(schema.user)
    .leftJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.user.id))
    .where(inArray(schema.user.id, [...new Set(ids)]));
  for (const person of people) known.set(person.id, { ownName: person.name, hostName: person.displayName ?? person.name, handle: person.handle });
  return known;
}

/**
 * The other person as this person knows them in one conversation: the customer knows his host by
 * her host name (never her account name); the host knows her customer by his own name.
 *
 * `nobody`: what someone is called whose name cannot be read at all, "this person", in the reader's language
 * (the area "messages"). English when the caller hands none.
 */
function nameIn(known: Known | undefined, viewerRole: Role, nobody: string): string {
  if (!known) return nobody;
  return viewerRole === "customer" ? known.hostName : known.ownName;
}

export type ConversationView = {
  conversation: Conversation;
  role: Role;
  /** `nameless`: no name could be read at all, and `name` is "this person" as the caller handed it in (`nobody`). */
  other: { id: string; name: string; nameless: boolean };
  facts: ConversationFacts;
  verdict: Verdict;
  /** For a refusal: the one that is shown. "Book again" becomes "closed" when there is no way to book (decisions 11 and 21). */
  shownRefusal: Refusal | null;
  /** For the customer: where he can book this host, when he can. */
  bookHref: string | null;
  /** The same, with which way it was found. The website offers either; the phone app asks more about the member's way. */
  bookWay: BookWay | null;
  /** Oldest first. */
  messages: ConversationMessage[];
  /** True when older messages exist that are not on the page. */
  hasEarlier: boolean;
  /** True when the page shows a stretch of older messages that does not reach the latest. */
  hasLater: boolean;
  /** True when a message this person has not been shown yet lies before the first one on the page. */
  unshownBefore: boolean;
  /** The lowest message number on the page, for "Show earlier". */
  firstNumber: number | null;
};

/**
 * The other person as they are named INSIDE a sentence (`NameIn`, src/lib/home/person-words.ts): by name, or, for
 * someone whose name cannot be read at all, "this person" in the language of that very sentence. So a sentence that
 * still waits in English for its translation says "this person", whatever the reader's language.
 */
export function otherIn(other: ConversationView["other"]): NameIn {
  return other.nameless ? (inside: Language) => words(inside, "messages").nobody : other.name;
}

/**
 * Whether the page may tell the server "shown up to the highest message here". Only when no
 * message this person has not been shown yet lies before the first one on the page: such a
 * message was not on the page, and the mark is one number that covers everything below it. It
 * goes by the messages the page really holds, whichever way the page was asked for.
 */
export function mayMarkShown(view: Pick<ConversationView, "firstNumber" | "unshownBefore">): boolean {
  return view.firstNumber !== null && !view.unshownBefore;
}

/** A way for the customer of a conversation to book its host: the ordinary one, open to anyone, or the one only her member has. */
export type BookWay = { handle: string; way: "ordinary" | "member" };

/**
 * How this customer can book this host, or null when he cannot. It asks the booking code's own
 * question (`offerOf`): approved, not hidden, the account open and not paused, and hours to book.
 * For a member the same question is asked as for a member, so a page hidden from the public does
 * not stand in his way.
 */
async function bookWayFor(conversation: Conversation, now: Date): Promise<BookWay | null> {
  const open = await offerOf(conversation.hostId);
  if (open) return { handle: open.handle, way: "ordinary" };
  const forMember = await hostForMember(conversation.customerId, conversation.hostId, now);
  if (!forMember?.canBook) return null;
  const asMember = await offerOf(conversation.hostId, db, { forMember: true });
  return asMember ? { handle: asMember.handle, way: "member" } : null;
}

/**
 * Whether a message that still exists, that this person has not been shown, lies before this
 * message number. `shownMark` is the person's own mark. One question for the conversation's page
 * and for the phone app's "shown from A to B" (plans/45-phone-apps/17b-messages-between-two-people.md,
 * decision 8): the mark is one number that covers everything below it, so nothing may be marked
 * across such a message.
 */
export async function unshownLiesBefore(conversationId: string, shownMark: number, number: number): Promise<boolean> {
  if (number <= shownMark + 1) return false;
  const [unshown] = await db
    .select({ number: messages.number })
    .from(messages)
    .where(and(eq(messages.conversationId, conversationId), sql`${messages.number} > ${shownMark}`, sql`${messages.number} < ${number}`))
    .limit(1);
  return Boolean(unshown);
}

/**
 * Everything the conversation's page shows, for one of its two people; null for anyone else.
 *
 * Which messages: every one this person has not been shown yet and at least the latest 50
 * (decision 29), so nothing can count as shown that was not on the page. `from` is the message
 * number "Show earlier" asked for: the page then holds the messages from that number on. Never
 * more than 500 at once; a stretch of old messages that does not reach the latest says so
 * (`hasLater`). Whatever the page holds, it never marks as shown a message that lies before its
 * first one (`unshownBefore`, `mayMarkShown`). `messages: false` leaves the messages out, for a
 * caller that needs only the rest. `nobody`: see `nameIn`.
 */
export async function viewFor(userId: string, conversationId: string, now: Date, options: { from?: number; messages?: boolean; nobody?: string } = {}): Promise<ConversationView | null> {
  const conversation = await conversationFor(userId, conversationId);
  if (!conversation) return null;
  const role: Role = userId === conversation.hostId ? "host" : "customer";
  const otherId = role === "host" ? conversation.customerId : conversation.hostId;
  const facts = await factsFor(db, conversation, userId, now);
  const verdict = mayWrite(facts, now);
  const known = (await namesOf([otherId])).get(otherId);
  // No way to book is offered across a block, or after an old "End call and report" (decision 21; never after an "End call now", plans/51).
  const bookWay = role === "customer" && !facts.stopped && !facts.blockedByMe && !facts.blockedByOther ? await bookWayFor(conversation, now) : null;
  const bookHref = bookWay ? `/@${bookWay.handle}` : null;

  let shown: ConversationMessage[] = [];
  let hasLater = false;
  const shownMark = role === "host" ? conversation.hostShownNumber : conversation.customerShownNumber;
  const inThis = eq(messages.conversationId, conversation.id);
  if (options.messages !== false) {
    const from = options.from;
    if (from !== undefined && Number.isInteger(from) && from > 0) {
      // Older messages were asked for: from that number on, oldest first. Whatever this person has or has not been
      // shown yet plays no part here, so "Show earlier" always moves.
      shown = await db.select().from(messages).where(and(inThis, gte(messages.number, from))).orderBy(asc(messages.number)).limit(MOST_SHOWN);
      hasLater = shown.length > 0 && shown[shown.length - 1].number < conversation.lastNumber;
    } else {
      const usual = Math.max(1, Math.min(shownMark + 1, conversation.lastNumber - CONVERSATION.shown + 1));
      const newestFirst = await db.select().from(messages).where(and(inThis, gte(messages.number, usual))).orderBy(desc(messages.number)).limit(MOST_SHOWN);
      shown = newestFirst.reverse();
    }
  }
  const firstNumber = shown.length > 0 ? shown[0].number : null;
  const [earlier] = firstNumber === null ? [] : await db.select({ number: messages.number }).from(messages).where(and(inThis, sql`${messages.number} < ${firstNumber}`)).limit(1);
  // A message that still exists, that this person has not been shown, and that lies before the page's first one.
  const unshown = firstNumber !== null && (await unshownLiesBefore(conversation.id, shownMark, firstNumber));

  return {
    conversation,
    role,
    other: { id: otherId, name: nameIn(known, role, options.nobody ?? MESSAGES_WORDS.nobody), nameless: !known },
    facts,
    verdict,
    shownRefusal: verdict.ok ? null : shownRefusalFor(verdict.why, bookHref !== null, facts.stopped),
    bookHref,
    bookWay,
    messages: shown,
    hasEarlier: Boolean(earlier),
    hasLater,
    unshownBefore: unshown,
    firstNumber,
  };
}

/**
 * Why a message was not sent, in words for the person who pressed. Asked only after a refusal.
 * One function for the website's box and for the phone app's door, so the two cannot say
 * different things. `own`: what the door says its own way. The name the other person is called by
 * (the app is never sent a name with an email address in it), and the wording for a refusal by the
 * writing rules, because one sentence differs in the app
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 13). Everything else is said
 * here, for both.
 *
 * `language`: the reader's (plans/171, part 4, piece 4e). The sentences are those of the area "messages-refusals";
 * an empty message is refused with the sentence of an empty post (the area "posts-refusals": a sentence stands
 * once), and a message the word filter held back with the one sentence of the area "messages-terms".
 */
export async function refusedWords(
  userId: string,
  conversationId: string,
  result: Extract<SendResult, { ok: false }>,
  language: Language,
  own?: { name: (view: ConversationView) => NameIn; refusal: (view: ConversationView, refused: Extract<SendResult, { kind: "refused" }>) => string | Promise<string> },
): Promise<string> {
  const said = words(language, "messages-refusals");
  if (result.kind === "not_found") return said.notFound;
  if (result.kind === "text") {
    if (result.which === "too_long") return tooLongWords(said, language);
    if (result.which === "empty") return words(language, "posts-refusals").nothing;
    return result.which === "not_allowed" ? notAllowedWords(words(language, "messages-terms"), language) : said.wrong;
  }
  // Only the name and whether he can book are needed here, not the messages.
  const view = await viewFor(userId, conversationId, new Date(), { messages: false, nobody: words(language, "messages").nobody });
  if (!view) return said.notFound;
  if (result.kind === "limit") return limitWords(said, result.problem, own ? own.name(view) : otherIn(view.other), language);
  if (own) return own.refusal(view, result);
  // The same sentence the page itself shows for this state: a form sent a moment too late gives nothing else away.
  return refusalWords(said, shownRefusalFor(result.why, view.bookHref !== null, result.stopped), otherIn(view.other), language);
}

/**
 * A message of the other person that this person has not been shown yet. For a query over
 * conversations. The outer table's columns are written out with the table's name: in the list of
 * things a query selects, a column put in by reference is written without it, and inside this
 * inner query a bare "id" would be the message's own.
 */
const hasNewFor = (userId: string) =>
  sql<boolean>`exists (select 1 from "conversation_messages" m where m.conversation_id = "conversations"."id" and m.sender_id <> ${userId} and m.number > case when "conversations"."host_id" = ${userId} then "conversations"."host_shown_number" else "conversations"."customer_shown_number" end)`;

const mineOf = (userId: string) => or(eq(conversations.hostId, userId), eq(conversations.customerId, userId));

/** In how many conversations the other person wrote something this person has not been shown. */
export async function newConversationCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(conversations)
    .where(and(mineOf(userId), hasNewFor(userId)));
  return row?.n ?? 0;
}

/**
 * What the top bar shows for messages (plans/202-messages-bubble-and-split-screen.md, rules A2, A3 and B3).
 * `has`: the person's Messages page holds something (a notice from the app, or a conversation with a message in
 * it), so the speech bubble is drawn. `unread`: how many lines of that page's list are unread: the conversations
 * with something new for them (plans/49), plus one when anything the app wrote to them is unread (plans/47), since
 * the app is one line of the list however many notices it holds. The same two tests the list itself goes by
 * (inbox.ts), so the number is the number of bold lines. One question to the database, because every page of a
 * logged-in person asks it.
 */
export async function topBar(userId: string): Promise<{ has: boolean; unread: number }> {
  const rows = await db.execute<{ has: boolean; n: number }>(sql`
    select
      (exists (select 1 from "messages" where "user_id" = ${userId})
        or exists (select 1 from "conversations" c where (c."host_id" = ${userId} or c."customer_id" = ${userId}) and exists (select 1 from "conversation_messages" m where m.conversation_id = c."id"))) as has,
      (exists (select 1 from "messages" where "user_id" = ${userId} and "read_at" is null))::int
      + (select count(*) from "conversations" where ("host_id" = ${userId} or "customer_id" = ${userId}) and ${hasNewFor(userId)})::int as n`);
  return { has: rows[0]?.has === true, unread: Number(rows[0]?.n ?? 0) };
}

/** The number on the speech bubble alone. */
export async function topBarCount(userId: string): Promise<number> {
  return (await topBar(userId)).unread;
}

/** `role`: what the reader is in this conversation, its host or its customer. */
/** `otherId`: the other person, for the page's own lookups (a photo); it is never sent anywhere. */
export type ListedConversation = { id: string; otherId: string; name: string; role: Role; lastMessageAt: Date; hasNew: boolean };

/**
 * This person's conversations that hold a message: those with something new first, then the
 * latest (the Messages page then puts them in order of time itself, plans/202, rule B4). One that was only opened, and one whose messages have all been deleted, is not listed.
 * At most 200; because the new ones come first, one that the top bar counts is always among them
 * (short of 200 conversations with something new at once). `nobody`: see `nameIn`.
 */
export async function conversationsOf(userId: string, nobody: string = MESSAGES_WORDS.nobody): Promise<ListedConversation[]> {
  const hasNew = hasNewFor(userId);
  const rows = await db
    .select({ conversation: conversations, hasNew })
    .from(conversations)
    .where(and(mineOf(userId), sql`exists (select 1 from "conversation_messages" m where m.conversation_id = "conversations"."id")`))
    .orderBy(sql`${hasNew} desc`, desc(conversations.lastMessageAt))
    .limit(MOST_LISTED);
  const otherOf = (conversation: Conversation) => (conversation.hostId === userId ? conversation.customerId : conversation.hostId);
  const known = await namesOf(rows.map((row) => otherOf(row.conversation)));
  return rows.map(({ conversation, hasNew: isNew }) => ({
    id: conversation.id,
    otherId: otherOf(conversation),
    // Chosen for each conversation: where this person is the customer, the other one is named as his host.
    name: nameIn(known.get(otherOf(conversation)), conversation.customerId === userId ? "customer" : "host", nobody),
    role: conversation.customerId === userId ? ("customer" as const) : ("host" as const),
    lastMessageAt: conversation.lastMessageAt ?? conversation.createdAt,
    hasNew: Boolean(isNew),
  }));
}

/**
 * This person's own browser has shown the conversation up to this message number. Their mark only
 * ever goes up, and never past the last message there is; a late word from an older tab changes
 * nothing. Someone else's conversation changes nothing.
 */
export async function markShownUpTo(userId: string, conversationId: string, number: number): Promise<void> {
  if (!isConversationId(conversationId) || !Number.isInteger(number) || number < 1) return;
  const upTo = sql`least(${number}, ${conversations.lastNumber})`;
  await db
    .update(conversations)
    .set({ hostShownNumber: sql`greatest(${conversations.hostShownNumber}, ${upTo})` })
    .where(and(eq(conversations.id, conversationId), eq(conversations.hostId, userId)));
  await db
    .update(conversations)
    .set({ customerShownNumber: sql`greatest(${conversations.customerShownNumber}, ${upTo})` })
    .where(and(eq(conversations.id, conversationId), eq(conversations.customerId, userId)));
}

/**
 * The customer's switch for this one host (decision 13). Only the customer of the conversation
 * can move it; for anyone else nothing changes. Gives back whether it was theirs to move.
 */
export async function setMuted(userId: string, conversationId: string, on: boolean, now: Date): Promise<boolean> {
  if (!isConversationId(conversationId)) return false;
  const changed = await db
    .update(conversations)
    // Switching it on twice keeps the first moment.
    .set({ customerMutedAt: on ? sql`coalesce(${conversations.customerMutedAt}, ${now.toISOString()}::timestamptz)` : null })
    .where(and(eq(conversations.id, conversationId), eq(conversations.customerId, userId)))
    .returning({ id: conversations.id });
  return changed.length > 0;
}
