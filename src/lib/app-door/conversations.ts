/**
 * Messages between a host and a customer, for the phone app
 * (plans/45-phone-apps/17b-messages-between-two-people.md): what the website's Messages page and
 * a conversation's page show, from the very same functions (src/lib/conversations) and with the
 * very same sentences (src/lib/conversations/words.ts). No rule lives here: who may write, the
 * limits, what counts as shown and which sentence is said are all the website's.
 *
 * The answers are built field by field. The website's own reading hands this file more than the
 * app may have: both people's ids, the facts the rules decided by, the rules' own name for a
 * refusal, the other person's "shown" mark, each message's writer and its once-only key. Only the
 * fields named below are copied, so none of those can travel by accident.
 *
 * The other person's name is decided once for each answer (`otherOf`): a person can save their
 * email address as their name, and the app is never sent one. Such a person is called "A
 * customer" or "A host", and "this customer" or "this host" inside a sentence.
 *
 * Only conversations are read. What Connect itself wrote to a person ("From Connect" on the
 * website's Messages page) is never read here, and the number on the app's "Messages" counts
 * conversations only.
 */
import { CONNECT_MESSAGES_WORDS, connectNewFor } from "./connect-messages";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { END_WORDS } from "@/lib/call-page/end-words";
import { conversationFor, conversationsOf, type ConversationView, markShownUpTo, mayMarkShown, newConversationCount, refusedWords, setMuted, unshownLiesBefore, viewFor } from "@/lib/conversations/read";
import { CONVERSATION } from "@/lib/conversations/rules";
import { mayMessageHost, openConversation, sendMessage } from "@/lib/conversations/send";
import { hostProfileFor } from "@/lib/profiles/host-page";
import { APP_CONVERSATION_WORDS, appRefusalWords, CONVERSATION_WORDS } from "@/lib/conversations/words";
import { memberBookingView } from "@/lib/membership/book";
import { callStillToCome } from "@/lib/safety/block-check";
import { BLOCK_WORDS } from "@/lib/safety/block-words";
import { block, BlockError } from "@/lib/safety/blocks";
import { REPORT_WORDS } from "@/lib/safety/report-words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { type AppRequest, appRequest, refuse } from "./gate";
import { contactByKey, inSentences, named } from "./people";
import { mayInApp } from "./rules";
import type { AppConversation, AppConversationCount, AppConversationOpened, AppConversations, AppMessageSent, AppSwitches } from "./types";

/** How long after an answer the app asks again while a conversation is in front. The website's page asks as often. */
const REFRESH_SECONDS = 5;

/**
 * The gate of every address under /api/app/conversations (decisions 3 and 4): someone signed in,
 * with a confirmed email address and the terms accepted, from a copy of the app that is not too
 * old; and then the apps' own switch for messages. A paused person is let in on purpose: as on
 * the website they still read, report, block and move their switch, and when they press Send the
 * writing rules answer with their own sentence.
 */
export async function messagesRequest(request: Request): Promise<AppRequest | Response> {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  return asked.switches.appConversations ? asked : refuse("switched_off");
}

/** The Messages place: the list of a person's conversations, their own switch for alerts, and how to reach Connect. */
export async function conversationsFor(person: { id: string }): Promise<AppConversations> {
  const list = await conversationsOf(person.id);
  const [me] = await db.select({ alerts: schema.user.messageAlerts }).from(schema.user).where(eq(schema.user.id, person.id));
  const connectNew = await connectNewFor(person);
  return {
    title: CONVERSATION_WORDS.messagesTitle,
    list: list.map((one) => ({ id: one.id, name: named(one.name, one.role === "host" ? "customer" : "host").name, at: one.lastMessageAt.toISOString(), new: one.hasNew ? CONVERSATION_WORDS.isNew : null })),
    none: list.length === 0 ? APP_CONVERSATION_WORDS.noConversations : null,
    alerts: { label: APP_CONVERSATION_WORDS.alerts, on: me?.alerts ?? true },
    reach: APP_CONVERSATION_WORDS.reach(SUPPORT_EMAIL),
    connect: { label: CONNECT_MESSAGES_WORDS.title, new: connectNew > 0 ? CONNECT_MESSAGES_WORDS.newOnes(connectNew) : null },
  };
}

/** The number on the place "Messages": conversations with something new, and nothing else. */
export async function conversationCountFor(person: { id: string }): Promise<AppConversationCount> {
  return { count: await newConversationCount(person.id), connect: await connectNewFor(person) };
}

/** The person's own switch for alerts about new messages. Answers with the list as it now stands. */
export async function setAlertsFor(person: { id: string }, on: boolean): Promise<AppConversations> {
  await db.update(schema.user).set({ messageAlerts: on }).where(eq(schema.user.id, person.id));
  return conversationsFor(person);
}

/** The other person of a conversation as the app may be sent them: by name, or, for a name with an email address in it, by what they are to the reader. */
const otherOf = (view: ConversationView) => named(view.other.name, view.role === "host" ? "customer" : "host");

/**
 * Whether the app has a way for the customer of this conversation to book its host, and her page
 * if so (decision 13, as changed by the code-level plan and Astra's point 1).
 *
 * The ordinary way counts as on the website. A member's way (her page is hidden from the public)
 * counts only by the question the app's host page asks before it offers a member's times: is
 * there a month he can book from, with enough time left in it for at least one length of call,
 * and may the app use it as the apps' switch for memberships stands (a month whose money is only
 * held is booked from only where the app may take a monthly payment). The website's own lookup
 * asks none of these, so it is not enough here.
 */
async function appBookWay(view: ConversationView, switches: AppSwitches, now: Date): Promise<{ handle: string } | null> {
  const found = view.bookWay;
  if (!found) return null;
  if (found.way === "ordinary") return { handle: found.handle };
  if (switches.memberships === "off") return null;
  const member = await memberBookingView(view.conversation.customerId, view.conversation.hostId, now);
  if (!member || member.lengths.length === 0) return null;
  return mayInApp(switches.memberships, member.month.status === "held" ? "book_held" : "book_paid") ? { handle: found.handle } : null;
}

/**
 * One conversation, for one of its two people; null for anyone else and for one that does not
 * exist. `from`: the message number "Show earlier messages" asked for; a stretch that holds
 * nothing is answered with the latest one, as the website's page does.
 */
export async function conversationPageFor(person: { id: string }, id: string, switches: AppSwitches, now: Date, options: { from?: number; notice?: string | null } = {}): Promise<AppConversation | null> {
  let view = await viewFor(person.id, id, now, { from: options.from });
  if (view && options.from !== undefined && view.messages.length === 0) view = await viewFor(person.id, id, now);
  if (!view) return null;
  const { conversation, role, facts, verdict, messages } = view;
  const other = otherOf(view);
  // The name as a heading, and as it stands inside a sentence.
  const name = other.inWords;
  const book = await appBookWay(view, switches, now);
  const highest = messages.length > 0 ? messages[messages.length - 1].number : 0;
  // Only this person's own mark is read, and only to say whether there is anything to report as shown.
  const ownMark = role === "host" ? conversation.hostShownNumber : conversation.customerShownNumber;
  // The customer's switch is his to see once it can mean something: the two have talked, or it is on (the website's condition).
  const showSwitch = role === "customer" && (facts.talked || facts.muted) && !facts.blockedByMe && !facts.blockedByOther;
  // "Block" is offered to someone who has not blocked the other person, and again for as long as a call between
  // the two still stands that blocking could not cancel (decision 11).
  const mayBlock = !facts.blockedByMe || (await callStillToCome(conversation.hostId, conversation.customerId, now));
  return {
    id: conversation.id,
    name: other.name,
    you: CONVERSATION_WORDS.you,
    // "Mine or not" is worked out here: the writer's id does not travel. The words are the person's own, exactly as written.
    messages: messages.map((message) => ({ number: message.number, mine: message.senderId === person.id, at: message.createdAt.toISOString(), words: message.body })),
    earlier: view.hasEarlier && view.firstNumber !== null ? { label: CONVERSATION_WORDS.showEarlier, from: Math.max(1, view.firstNumber - CONVERSATION.shown) } : null,
    latest: view.hasLater ? CONVERSATION_WORDS.backToLatest : null,
    none: messages.length > 0 ? null : conversation.lastNumber > 0 ? CONVERSATION_WORDS.noneRemain : CONVERSATION_WORDS.noMessagesYet,
    // The line beside the box names no rules page: the website's speaks about things the apps do not have (decision 6).
    box: verdict.ok ? { label: CONVERSATION_WORDS.write(name), max: CONVERSATION.maxChars, send: CONVERSATION_WORDS.send, sending: CONVERSATION_WORDS.sending, line: CONVERSATION_WORDS.staysOnConnect } : null,
    closed: verdict.ok ? null : inSentences(appRefusalWords(verdict.why, name, book !== null, facts.stopped), other),
    book: book ? { label: CONVERSATION_WORDS.bookATime(name), handle: book.handle } : null,
    mute: showSwitch
      ? { button: facts.muted ? CONVERSATION_WORDS.unmute(name) : CONVERSATION_WORDS.mute(name), explanation: facts.muted ? null : CONVERSATION_WORDS.muteExplained(name), set: !facts.muted }
      : null,
    // The question before blocking is the app's own sentence about what blocking ends: it says that writing stops,
    // names a membership only while memberships are in the apps, and never names anything else that ends.
    block: mayBlock ? { label: BLOCK_WORDS.label(name), sure: inSentences(END_WORDS.blockWhat(name, { memberships: switches.memberships !== "off" }, role === "host" ? "customer" : "host"), other), yes: BLOCK_WORDS.yes, no: BLOCK_WORDS.no } : null,
    report: REPORT_WORDS.reportMessage,
    // By the website's own test: never across a message this person has not been shown that lies before the stretch.
    shown: highest > ownMark && mayMarkShown(view) && view.firstNumber !== null ? { from: view.firstNumber, to: highest } : null,
    offline: { old: APP_CONVERSATION_WORDS.mayBeOld, notConfirmed: CONVERSATION_WORDS.notConfirmed, kept: CONVERSATION_WORDS.notSentCopy },
    refreshSeconds: REFRESH_SECONDS,
    notice: options.notice ?? null,
  };
}

/**
 * "Write to …" from a call: opens the conversation of the call's two people and gives back its
 * id, or null when this person may not (the website's `openConversation`: someone else's call, a
 * call that is none, two people who could not write at all). A refusal makes nothing.
 */
export async function openFromCall(person: { id: string }, callId: string): Promise<AppConversationOpened | null> {
  const id = await openConversation({ userId: person.id, callId });
  return id ? { id } : null;
}

/**
 * "Message" on a host's page (plans/157, part 3): the host is named by her handle, the person asking is her
 * customer. Offered only where `mayMessageHost` says so; the website's `openConversation` decides again.
 */
export async function openFromHostPage(person: { id: string }, handle: string): Promise<AppConversationOpened | null> {
  // (Her page as this person may open it: a member also reaches one that is not open to all. Astra's read.)
  const profile = await hostProfileFor(person, handle);
  if (!profile || !(await mayMessageHost(person.id, profile.userId))) return null;
  const id = await openConversation({ userId: person.id, hostId: profile.userId });
  return id ? { id } : null;
}

/**
 * "Write to …" from Contacts: a host beside someone who was her customer, named by the mark her
 * own list sent for him (part 17). The mark is resolved against her list as it is at this moment,
 * and only an entry that says he was her customer counts; then the website's own
 * `openConversation`, with her as the host. A mark that stands for nobody on her list (a stale
 * one, another host's, someone who was only her host) is refused like every other refusal. Someone
 * she has blocked, or who blocked her, is no longer on that list; a conversation that is already
 * there stays readable from Messages.
 */
export async function openFromContact(person: { id: string }, key: string, now: Date): Promise<AppConversationOpened | null> {
  const contact = await contactByKey(person.id, key, now);
  if (!contact?.wasMyCustomer) return null;
  const id = await openConversation({ userId: person.id, customerId: contact.userId });
  return id ? { id } : null;
}

/**
 * Sends one message, on the website's own `sendMessage`. "Sent" comes back with the key this
 * person's own phone just sent and the message's number: the only place a key is ever in an
 * answer. A refusal comes back as the sentence the website would show, but for the one sentence
 * of decision 13. The same key and words again answer "sent" again, whatever has happened to the
 * conversation since: the saved message is looked for before the rules are.
 */
export async function sendFor(person: { id: string }, conversationId: string, input: { text: string; key: string }, switches: AppSwitches): Promise<{ sent: AppMessageSent } | { notFound: true } | { refused: string }> {
  const result = await sendMessage({ conversationId, senderId: person.id, text: input.text, sendKey: input.key });
  if (result.ok) return { sent: { sent: true, key: input.key, number: result.number } };
  if (result.kind === "not_found") return { notFound: true };
  // The one decision of the reading above, asked again for a message sent a moment too late.
  // The sentence names the other person as every other answer of this door does.
  const seen: { other: ReturnType<typeof otherOf> | null } = { other: null };
  const called = (view: ConversationView) => (seen.other = otherOf(view)).inWords;
  const words = await refusedWords(person.id, conversationId, result, {
    name: called,
    refusal: async (view, refused) => appRefusalWords(refused.why, called(view), (await appBookWay(view, switches, new Date())) !== null, refused.stopped),
  });
  return { refused: seen.other ? inSentences(words, seen.other) : words };
}

/**
 * "Shown from A to B" (decision 8). Checked here: both are whole numbers with 1 ≤ A ≤ B, and B is
 * not past the conversation's last message (a higher B is refused, not cut down to a newer
 * message). Then the website's question again: if a message this person has not been shown lies
 * before A, nothing is marked. Only this person's own mark is ever moved, and only up. What is
 * trusted is that the phone reports the stretch it was given, as the website trusts the browser.
 *
 * Answers with the number for the place "Messages" as it now stands.
 */
export async function markShownFor(person: { id: string }, conversationId: string, from: unknown, to: unknown): Promise<AppConversationCount | "not_found" | "not_valid"> {
  if (typeof from !== "number" || typeof to !== "number" || !Number.isInteger(from) || !Number.isInteger(to) || from < 1 || from > to) return "not_valid";
  const conversation = await conversationFor(person.id, conversationId);
  if (!conversation) return "not_found";
  if (to > conversation.lastNumber) return "not_valid";
  const ownMark = conversation.hostId === person.id ? conversation.hostShownNumber : conversation.customerShownNumber;
  if (!(await unshownLiesBefore(conversation.id, ownMark, from))) await markShownUpTo(person.id, conversation.id, to);
  return conversationCountFor(person);
}

/**
 * The customer's switch for this one host (decision 12). The app sends the position the server
 * named, so the same press sent twice ends in the same place. Null for anyone but the customer of
 * that conversation: nobody else is told that the switch exists.
 */
export async function muteFor(person: { id: string }, conversationId: string, on: boolean, switches: AppSwitches, now: Date): Promise<AppConversation | null> {
  if (!(await setMuted(person.id, conversationId, on, now))) return null;
  return conversationPageFor(person, conversationId, switches, new Date(), { notice: on ? CONVERSATION_WORDS.muted : CONVERSATION_WORDS.unmuted });
}

/**
 * Blocks the other person of a conversation (decision 11): the ordinary block, on the website's
 * own function. Who that person is comes from the conversation; the app never names anyone.
 * Answers with the conversation as it now stands and what was done.
 */
export async function blockFor(person: { id: string }, conversationId: string, switches: AppSwitches, now: Date): Promise<AppConversation | null> {
  const conversation = await conversationFor(person.id, conversationId);
  if (!conversation) return null;
  const otherId = conversation.hostId === person.id ? conversation.customerId : conversation.hostId;
  let notice: string = BLOCK_WORDS.done;
  try {
    notice = BLOCK_WORDS.after(await block({ blockerId: person.id, blockedId: otherId, now }));
  } catch (error) {
    notice = error instanceof BlockError ? error.message : BLOCK_WORDS.wrong;
  }
  return conversationPageFor(person, conversation.id, switches, new Date(), { notice });
}
