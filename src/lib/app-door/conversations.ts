/**
 * Messages between a host and a customer, for the phone app
 * (plans/45-phone-apps/17b-messages-between-two-people.md): what the website's Messages page and
 * a conversation's page show, from the very same functions (src/lib/conversations) and with the
 * very same sentences (the areas "messages", "messages-refusals" and "messages-terms"). No rule lives here: who
 * may write, the limits, what counts as shown and which sentence is said are all the website's.
 *
 * Every answer is said in the asker's language (plans/171, part 4, piece 4e): each function is handed
 * `asked.language`. What a person wrote is sent as it was written. Still English: "Report", and "Block" with its
 * question and its answers, which are the words of a report and of a block.
 *
 * The answers are built field by field. The website's own reading hands this file more than the
 * app may have: both people's ids, the facts the rules decided by, the rules' own name for a
 * refusal, the other person's "shown" mark, each message's writer and its once-only key. Only the
 * fields named below are copied, so none of those can travel by accident.
 *
 * The other person's name is decided once for each answer (`otherOf`): a person can save their
 * email address as their name, and the app is never sent one. Such a person is called "A
 * customer" or "A host" in the asker's language, and "this customer" or "this host" inside a sentence, in the
 * language of that sentence: English while the sentence still waits for its translation.
 *
 * Only conversations are read. What Connect itself wrote to a person ("From Connect" on the
 * website's Messages page) is never read here, and the number on the app's "Messages" counts
 * conversations only.
 */
import { connectNewFor } from "./connect-messages";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { conversationLinesFor } from "@/lib/conversations/inbox";
import { conversationFor, type ConversationView, markShownUpTo, mayMarkShown, newConversationCount, refusedWords, setMuted, unshownLiesBefore, viewFor } from "@/lib/conversations/read";
import { CONVERSATION } from "@/lib/conversations/rules";
import { mayMessageHost, openConversation, sendMessage } from "@/lib/conversations/send";
import { hostProfileFor } from "@/lib/profiles/host-page";
import { appRefusalWords } from "@/lib/conversations/words";
import { APP_NAME } from "@/lib/home/app-name";
import { messageToSaid } from "@/lib/home/home-host-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { fromAppSaid, namedSaid, newOnesSaid, storedSaid } from "@/lib/home/messages-words";
import { appMessagesOf } from "@/lib/messages/messages";
import { say } from "@/lib/home/say";
import { memberBookingView } from "@/lib/membership/book";
import { callStillToCome } from "@/lib/safety/block-check";
import { blockFactsBetween } from "@/lib/safety/block-facts";
import { blockAfterSaid, blockLabelSaid, blockWhatSaid } from "@/lib/safety/block-words";
import { block, BlockError } from "@/lib/safety/blocks";
import { blockSaidIn } from "@/lib/safety/said";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { type AppRequest, appRequest, refuse } from "./gate";
import { contactByKey, named } from "./people";
import { mayInApp } from "./rules";
import type { AppConversation, AppConversationCount, AppConversationOpened, AppConversations, AppMessageSent, AppSwitches } from "./types";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { standIns } from "@/words/stand-ins";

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
  return asked.switches.appConversations ? asked : refuse("switched_off", undefined, undefined, asked.language);
}

/**
 * The Messages place: the list of a person's conversations, their own switch for alerts, and how to reach Connect.
 * `language`: the asker's (`AppRequest.language`).
 *
 * One list, as on the website (plans/202-messages-bubble-and-split-screen.md, part 2): the conversations newest
 * first, each with the first words of its latest message and the other person's photo where this person may see
 * it, and what the app itself wrote as one line among them. That line is made only from the kinds of notice the
 * apps may show (`appMessagesOf`), never from the website's whole list.
 */
export async function conversationsFor(person: { id: string }, language: Language = ENGLISH): Promise<AppConversations> {
  const said = words(language, "messages");
  const list = await conversationLinesFor(person.id, said.nobody);
  const you = words(language, "room").chatYou;
  // How many are new is read before the newest one: a notice that arrives in between is then a line that is not
  // bold yet, never a "1 new" with no line to show it on.
  const connectNew = await connectNewFor(person);
  // The newest notice the apps may show. If it cannot be read, the line is left out and the rest is given as before.
  const newest = await appMessagesOf(person.id).then(
    (all) => all[0] ?? null,
    (error: unknown) => {
      console.error("[app messages] Connect's newest message could not be read", error);
      return undefined;
    },
  );
  // (Not read: the entry goes out as a server from before sent it, and the app keeps it on top.)
  const asLine = newest === undefined ? {} : { name: APP_NAME, at: newest ? newest.createdAt.toISOString() : null, words: newest ? storedSaid(said, newest.subject) : null };
  const [me] = await db.select({ alerts: schema.user.messageAlerts }).from(schema.user).where(eq(schema.user.id, person.id));
  return {
    // (The place's name is the top bar's word: the area "frame".)
    title: words(language, "frame").messages,
    list: list.map((one) => ({ id: one.key, name: named(one.name, one.role === "host" ? "customer" : "host", language).name, at: one.at.toISOString(), new: one.unread ? said.isNew : null, words: `${one.mine ? `${you}: ` : ""}${one.words}`, photoId: one.photoId })),
    none: list.length === 0 ? said.app.noConversations : null,
    alerts: { label: said.app.alerts, on: me?.alerts ?? true },
    reach: say(said.app.reach, { app: APP_NAME, address: SUPPORT_EMAIL }, language),
    // (`count`: the number itself, for the sentence a screen reader hears, which the app says in that sentence's own language.)
    connect: { label: fromAppSaid(said, language), new: connectNew > 0 ? newOnesSaid(said, connectNew, language) : null, count: connectNew, ...asLine },
  };
}

/** The number on the place "Messages": conversations with something new, and nothing else. */
export async function conversationCountFor(person: { id: string }): Promise<AppConversationCount> {
  return { count: await newConversationCount(person.id), connect: await connectNewFor(person) };
}

/** The person's own switch for alerts about new messages. Answers with the list as it now stands. */
export async function setAlertsFor(person: { id: string }, on: boolean, language: Language = ENGLISH): Promise<AppConversations> {
  await db.update(schema.user).set({ messageAlerts: on }).where(eq(schema.user.id, person.id));
  return conversationsFor(person, language);
}

/**
 * The other person of a conversation as the app may be sent them: by name, or, for a name with an email address in
 * it, by what they are to the reader.
 *
 * `name`: as a heading, which stands alone, in the reader's language. `inWords`: inside a sentence, and `first`:
 * at the start of one ("This customer", a form of its own and never made from the other); both are functions,
 * because a stand-in is said in the language of the sentence it goes into, English while that sentence still
 * waits for its translation (`NameIn`, src/lib/home/person-words.ts).
 */
function otherOf(view: ConversationView, language: Language) {
  const role = view.role === "host" ? "customer" : "host";
  // Someone whose name cannot be read at all is "this person" (the area "messages"), in the language asked for.
  const calledIn = (inside: Language) => named(view.other.nameless ? words(inside, "messages").nobody : view.other.name, role, inside);
  return {
    name: calledIn(language).name,
    inWords: (inside: Language) => calledIn(inside).inWords,
    first: (inside: Language) => {
      const called = calledIn(inside);
      return called.nameless ? standIns(inside)[role].thisFirst : called.name;
    },
  };
}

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
export async function conversationPageFor(person: { id: string }, id: string, switches: AppSwitches, now: Date, options: { from?: number; notice?: string | null; language?: Language } = {}): Promise<AppConversation | null> {
  const language = options.language ?? ENGLISH;
  const said = words(language, "messages");
  let view = await viewFor(person.id, id, now, { from: options.from, nobody: said.nobody });
  if (view && options.from !== undefined && view.messages.length === 0) view = await viewFor(person.id, id, now, { nobody: said.nobody });
  if (!view) return null;
  const { conversation, role, facts, verdict, messages } = view;
  const other = otherOf(view, language);
  // "Block" and its question are a block's words (the areas "block" and "block-terms"; plans/171, part 4, piece 4g).
  const blocking = blockSaidIn(language);
  // The name as it stands inside a sentence: in that sentence's language.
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
    // ("Me", "Send" and "Sending…" are the words of the chat in a call's room and of a form being sent: the areas "room" and "sign-in".)
    you: words(language, "room").chatYou,
    // "Mine or not" is worked out here: the writer's id does not travel. The words are the person's own, exactly as written.
    messages: messages.map((message) => ({ number: message.number, mine: message.senderId === person.id, at: message.createdAt.toISOString(), words: message.body })),
    earlier: view.hasEarlier && view.firstNumber !== null ? { label: said.showEarlier, from: Math.max(1, view.firstNumber - CONVERSATION.shown) } : null,
    latest: view.hasLater ? said.backToLatest : null,
    none: messages.length > 0 ? null : conversation.lastNumber > 0 ? said.noneRemain : said.noMessagesYet,
    // The line beside the box names no rules page: the website's speaks about things the apps do not have (decision 6).
    box: verdict.ok ? { label: messageToSaid(words(language, "home-host"), name, language), max: CONVERSATION.maxChars, send: words(language, "room").chatSend, sending: words(language, "sign-in").sending, line: "" } : null,
    closed: verdict.ok ? null : appRefusalWords(words(language, "messages-refusals"), verdict.why, name, book !== null, facts.stopped, language, other.first),
    book: book ? { label: namedSaid(said, "bookATime", name, language), handle: book.handle } : null,
    mute: showSwitch
      ? { button: namedSaid(said, facts.muted ? "unmute" : "mute", name, language), explanation: null, set: !facts.muted }
      : null,
    // The question before blocking is the app's own about what blocking ends between these two (plans/203, part D):
    // it says that writing stops, names a membership only while memberships are in the apps, and never a contribution.
    // (Where a name cannot be shown, "this customer" inside a sentence and "This customer" at the start of one: each
    // its own form, in the asker's language.)
    block: mayBlock
      ? { label: blockLabelSaid(blocking, other.inWords), sure: blockWhatSaid(blocking, { name: other.inWords, first: other.first }, role === "host" ? "customer" : "host", await blockFactsBetween(person.id, view.other.id, now, role === "host" ? "customer" : "host", switches.memberships !== "off")), yes: blocking.own.yes, no: blocking.shared.notNow }
      : null,
    // ("Report" stands once, under a host's video: the area "videos".)
    report: words(language, "videos").report,
    // By the website's own test: never across a message this person has not been shown that lies before the stretch.
    shown: highest > ownMark && mayMarkShown(view) && view.firstNumber !== null ? { from: view.firstNumber, to: highest } : null,
    offline: { old: say(said.app.mayBeOld, { app: APP_NAME }, language), notConfirmed: said.notConfirmed, kept: said.notSentCopy },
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
 *
 * `language`: the asker's, for the sentence of a refusal.
 */
export async function sendFor(person: { id: string }, conversationId: string, input: { text: string; key: string }, switches: AppSwitches, language: Language = ENGLISH): Promise<{ sent: AppMessageSent } | { notFound: true } | { refused: string }> {
  const result = await sendMessage({ conversationId, senderId: person.id, text: input.text, sendKey: input.key });
  if (result.ok) return { sent: { sent: true, key: input.key, number: result.number } };
  if (result.kind === "not_found") return { notFound: true };
  // The one decision of the reading above, asked again for a message sent a moment too late.
  // The sentence names the other person as every other answer of this door does.
  const sentence = await refusedWords(person.id, conversationId, result, language, {
    name: (view) => otherOf(view, language).inWords,
    refusal: async (view, refused) => {
      const other = otherOf(view, language);
      return appRefusalWords(words(language, "messages-refusals"), refused.why, other.inWords, (await appBookWay(view, switches, new Date())) !== null, refused.stopped, language, other.first);
    },
  });
  return { refused: sentence };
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
export async function muteFor(person: { id: string }, conversationId: string, on: boolean, switches: AppSwitches, now: Date, language: Language = ENGLISH): Promise<AppConversation | null> {
  if (!(await setMuted(person.id, conversationId, on, now))) return null;
  const said = words(language, "messages");
  return conversationPageFor(person, conversationId, switches, new Date(), { notice: on ? said.muted : said.unmuted, language });
}

/**
 * Blocks the other person of a conversation (decision 11): the ordinary block, on the website's
 * own function. Who that person is comes from the conversation; the app never names anyone.
 * Answers with the conversation as it now stands and what was done.
 *
 * `language`: the asker's, for the conversation and for what was done (a block's own sentence, the areas "block"
 * and "block-terms"; what a block is refused with, "block-refusals").
 */
export async function blockFor(person: { id: string }, conversationId: string, switches: AppSwitches, now: Date, language: Language = ENGLISH): Promise<AppConversation | null> {
  const conversation = await conversationFor(person.id, conversationId);
  if (!conversation) return null;
  const otherId = conversation.hostId === person.id ? conversation.customerId : conversation.hostId;
  const blocking = blockSaidIn(language);
  let notice: string = blocking.own.done;
  try {
    notice = blockAfterSaid(blocking, await block({ blockerId: person.id, blockedId: otherId, now }));
  } catch (error) {
    notice = error instanceof BlockError ? refusalSaid(error, language) : blocking.shared.wrong;
  }
  return conversationPageFor(person, conversation.id, switches, new Date(), { notice, language });
}
