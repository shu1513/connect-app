/**
 * The plain logic of messages between a host and a customer in the app
 * (plans/45-phone-apps/17b-messages-between-two-people.md): checking the server's answers before a
 * screen reads them, and the few things the app decides by itself (decisions 7 to 9): when a
 * message's once-only key is kept and when a new one is made, one send at a time, one reading at
 * a time, and "shown" only for a screen that is in front. No phone in it, so it can be tested on
 * its own.
 *
 * No rule about who may write is here, and no sentence about a conversation: the app shows what
 * the server says.
 */
import type { AppConnectMessages, AppConversation, AppConversationCount, AppConversationOpened, AppConversations, AppMessageSent, AppMessageWay, AppStart } from "../../../src/lib/app-door/types";
import type { Answer } from "./api-rules";
import { isId } from "./book-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const said = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0;

/**
 * Whether messages are in the app right now: only when the opening answer says so in so many
 * words. A server that does not send the switch yet has no addresses for messages either, so a
 * missing switch shows no Messages (decision 3).
 */
export function messagesOn(start: AppStart | null): boolean {
  return (start?.switches as { messages?: unknown } | undefined)?.messages === true;
}

/** Whether the server's answer about the list of conversations is whole. */
export function isConversations(value: unknown): value is AppConversations {
  if (!isThing(value) || !said(value.title) || !isTextOrNull(value.none) || !said(value.reach)) return false;
  if (!isThing(value.alerts) || !said(value.alerts.label) || typeof value.alerts.on !== "boolean") return false;
  if (!Array.isArray(value.list) || !value.list.every((one) => isThing(one) && isId(one.id) && isText(one.name) && isMoment(one.at) && isTextOrNull(one.new))) return false;
  // An empty list always comes with the sentence that says so: a screen with nothing on it would look broken.
  return value.list.length > 0 || said(value.none);
}

export function isConversationCount(value: unknown): value is AppConversationCount {
  return isThing(value) && typeof value.count === "number" && Number.isInteger(value.count) && value.count >= 0;
}

/**
 * The number on the place "Messages": the conversations with something new, and Connect's own new messages
 * (plans/142, rule D). A server from before that plan sends no second number, and then it is the first alone.
 */
/**
 * The number on the place "Messages": how many lines of its list are unread (plans/202, part 2). Each conversation
 * with something new is one, and what the app itself wrote is ONE line however many of its messages are new, so the
 * number is the number of bold lines on the screen.
 */
export function messagesTotal(counted: AppConversationCount): number {
  const connect = (counted as { connect?: unknown }).connect;
  return counted.count + (typeof connect === "number" && Number.isInteger(connect) && connect > 0 ? 1 : 0);
}

/**
 * One line of the Messages list. `conversationId`: null for the app's own line, which leads to its messages.
 * `words`: the first words of the latest message ("" from a server that sends none). `at`: null only for the app's
 * line from a server that does not say when. `mark`: what the server calls it when something is new ("New",
 * "2 new"), for the sentence a screen reader hears; null when nothing is.
 */
export type MessageLine = { key: string; conversationId: string | null; name: string; label: string; words: string; at: string | null; mark: string | null; count?: number; photoId: string | null };

/**
 * The lines of the Messages list as the screen draws them (plans/202, part 2): the conversations in the order the
 * server sent them, and the app's own line among them by its moment. A server from before says no moment for that
 * line: it then stands on top, where its entry was. With no message from the app to show (`at` null) there is no
 * such line. The app decides nothing else: which line is new is the server's word.
 */
export function linesOf(page: AppConversations): MessageLine[] {
  const lines: MessageLine[] = page.list.map((one) => {
    const more = one as { words?: unknown; photoId?: unknown };
    return { key: one.id, conversationId: one.id, name: one.name, label: one.name, words: isText(more.words) ? more.words : "", at: one.at, mark: one.new || null, photoId: said(more.photoId) ? more.photoId : null };
  });
  const connect = connectEntryOf(page.connect);
  if (!connect) return lines;
  const more = page.connect as { name?: unknown; at?: unknown; words?: unknown };
  const line = (at: string | null): MessageLine => ({ key: "connect", conversationId: null, name: said(more.name) ? more.name : connect.label, label: connect.label, words: isText(more.words) ? more.words : "", at, mark: connect.new, ...(connect.count === undefined ? {} : { count: connect.count }), photoId: null });
  // A server from before: the entry on top, as it was.
  if (more.at === undefined) return [line(null), ...lines];
  // Nothing from the app to show: no line.
  if (!isMoment(more.at)) return lines;
  const moment = Date.parse(more.at);
  const before = lines.findIndex((one) => one.at !== null && Date.parse(one.at) < moment);
  return before === -1 ? [...lines, line(more.at)] : [...lines.slice(0, before), line(more.at), ...lines.slice(before)];
}

/** The entry "From Creator Blvd" on the place "Messages", as the server sent it, or null: a server from before plans/142 sends none, and no entry is drawn. */
export function connectEntryOf(value: unknown): { label: string; new: string | null; count?: number } | null {
  if (!isThing(value) || !said(value.label) || !isTextOrNull(value.new)) return null;
  // How many are new, as a number: only for what a screen reader hears, and only where the server sent a whole one.
  const count = typeof value.count === "number" && Number.isInteger(value.count) && value.count >= 0 ? { count: value.count } : {};
  return { label: value.label, new: value.new || null, ...count };
}

const isWay = (value: unknown): value is AppMessageWay =>
  isThing(value) &&
  ((value.kind === "proposal" && isId(value.id)) || (value.kind === "call" && isId(value.id)) || (value.kind === "kept" && isId(value.id) && said(value.handle)) || (value.kind === "host" && said(value.handle)));

/** The screen a message's button leads to, or null: also for a screen this app does not know yet, and then the message is drawn without a button. */
export function wayOf(open: unknown): AppMessageWay | null {
  return isThing(open) && said(open.label) && isWay(open.to) ? open.to : null;
}

/** Whether the server's list "From Creator Blvd" is whole. (A button this app cannot follow does not break the list: `wayOf`.) */
export function isConnectMessages(value: unknown): value is AppConnectMessages {
  if (!isThing(value) || !said(value.title) || !isTextOrNull(value.none) || !isTextOrNull(value.latest) || !Array.isArray(value.list)) return false;
  const whole = (one: unknown) => isThing(one) && isId(one.id) && isText(one.subject) && isText(one.words) && isMoment(one.at) && isTextOrNull(one.new) && (one.open === null || isThing(one.open));
  return value.list.every(whole) && (value.list.length > 0 || said(value.none));
}

/**
 * The new messages on the list that are to be reported as shown now: only while the screen is in front in an app in
 * front, and each only once.
 */
export function newToReport(page: AppConnectMessages | null, front: { screen: boolean; app: boolean }, reported: ReadonlySet<string>): string[] {
  if (!page || !front.screen || !front.app) return [];
  return page.list.filter((one) => one.new !== null && !reported.has(one.id)).map((one) => one.id);
}

/** Whether the server's answer about one conversation is whole: every part the screen reads, and each button with everything it needs. */
export function isConversation(value: unknown): value is AppConversation {
  if (!isThing(value) || !isId(value.id) || !isText(value.name) || !said(value.you) || !said(value.report) || !isTextOrNull(value.latest) || !isTextOrNull(value.none) || !isTextOrNull(value.closed) || !isTextOrNull(value.notice)) return false;
  if (!Array.isArray(value.messages) || !value.messages.every((one) => isThing(one) && isNumber(one.number) && typeof one.mine === "boolean" && isMoment(one.at) && isText(one.words))) return false;
  const { earlier, box, book, mute, block, shown, offline } = value;
  if (earlier !== null && !(isThing(earlier) && said(earlier.label) && isNumber(earlier.from))) return false;
  if (box !== null && !(isThing(box) && said(box.label) && isNumber(box.max) && said(box.send) && said(box.sending) && isText(box.line))) return false;
  // Either the box, or the sentence why this person cannot write: one of the two, never both and never neither.
  if ((box === null) === (value.closed === null) || (value.closed !== null && !said(value.closed))) return false;
  if (book !== null && !(isThing(book) && said(book.label) && isText(book.handle) && /^[A-Za-z0-9_-]{1,80}$/.test(book.handle))) return false;
  if (mute !== null && !(isThing(mute) && said(mute.button) && isTextOrNull(mute.explanation) && typeof mute.set === "boolean")) return false;
  if (block !== null && !(isThing(block) && said(block.label) && said(block.sure) && said(block.yes) && said(block.no))) return false;
  if (shown !== null && !(isThing(shown) && isNumber(shown.from) && isNumber(shown.to) && shown.from <= shown.to)) return false;
  if (!isThing(offline) || !said(offline.old) || !said(offline.notConfirmed) || !said(offline.kept)) return false;
  return typeof value.refreshSeconds === "number" && value.refreshSeconds >= 1;
}

export function isMessageSent(value: unknown): value is AppMessageSent {
  return isThing(value) && value.sent === true && said(value.key) && isNumber(value.number);
}

export function isConversationOpened(value: unknown): value is AppConversationOpened {
  return isThing(value) && isId(value.id);
}

/** The number on the place "Messages", as the bottom bar writes it; null for none. */
export function badgeWords(count: number): string | null {
  return count > 0 ? (count > 99 ? "99+" : String(count)) : null;
}

/** The five places at the bottom: when one of them comes in front, the number on "Messages" is asked again. */
export function isPlace(path: string): boolean {
  return ["/", "/search", "/calls", "/messages", "/account"].includes(path);
}

// ---------------------------------------------------------------------------
// The box for writing (decision 9)
// ---------------------------------------------------------------------------

/**
 * What the box holds. Nothing of it is ever written to the phone's storage: it is gone when the
 * screen is.
 */
export type Draft = {
  /** What is in the box. */
  words: string;
  /** The once-only key of the message that was last tried, with the words it was made for. */
  tried: { key: string; words: string } | null;
  /** A try waits for its answer: the button cannot be pressed and the words cannot be changed. */
  sending: boolean;
  /** A try got no answer that can be believed: the message may or may not have been saved. */
  notKnown: boolean;
  /** The server's sentence for a try it refused. */
  refused: string | null;
};

export const NO_DRAFT: Draft = { words: "", tried: null, sending: false, notKnown: false, refused: null };

/**
 * The person typed. Not while a send waits for its answer. Other words are another message: the
 * key of the try before is let go at the first real change, so words that are changed and then
 * put back as they were are sent under a new key too, and what was said about the try before no
 * longer stands over them.
 */
export function typed(draft: Draft, words: string): Draft {
  if (draft.sending || words === draft.words) return draft;
  return { ...draft, words, tried: null, notKnown: false, refused: null };
}

/**
 * "Send" was pressed. Null when nothing is sent: a send is already waiting, or the box is empty.
 * One key for one message: the key of the last try is kept while the words have not been touched
 * (so a press after an answer that never came can never make a second message), and a new one is
 * made once they were changed and after the server has confirmed the last one.
 */
export function beginSend(draft: Draft, makeKey: () => string): { draft: Draft; send: { key: string; words: string } } | null {
  if (draft.sending || draft.words === "") return null;
  const tried = draft.tried && draft.tried.words === draft.words ? draft.tried : { key: makeKey(), words: draft.words };
  return { draft: { ...draft, tried, sending: true, refused: null }, send: tried };
}

/**
 * What became of a try:
 *   "sent"       the server said "sent" and named the very key that was sent: the box is emptied;
 *   "refused"    the rules refused this try, in the server's sentence: the words stay;
 *   "not_known"  no answer, an answer that cannot be read, or "sent" under another key: the message
 *                may or may not have been saved; the words and the key stay, and Send can be pressed again;
 *   "gone"       the door itself said no (signed out, this copy too old, messages off for the apps, not
 *                found): the screen is taken away, and nothing is said about sent or not sent.
 *
 * Only "sent" under the same key ends "not known". A refusal of a later try says why THAT try was
 * not taken; the first try can still have been saved. So a refusal leaves "not known" standing.
 */
export function afterSend(draft: Draft, sent: { key: string; words: string }, answer: Answer<unknown>): { draft: Draft; outcome: "sent" | "refused" | "not_known" | "gone" } {
  if (answer.ok) {
    if (isMessageSent(answer.data) && answer.data.key === sent.key) return { draft: NO_DRAFT, outcome: "sent" };
    return { draft: { ...draft, sending: false, notKnown: true }, outcome: "not_known" };
  }
  if (answer.code === "unreachable") return { draft: { ...draft, sending: false, notKnown: true }, outcome: "not_known" };
  if (answer.code === "not_valid") return { draft: { ...draft, sending: false, refused: answer.message }, outcome: "refused" };
  return { draft: { ...draft, sending: false }, outcome: "gone" };
}

/**
 * How the box looks, given whether this person may write right now (`open`: the server sent the
 * box with the conversation).
 *   - open: the words can be changed and sent.
 *   - closed, after a try with no answer: the words stay as they are, with "could not confirm" and
 *     the button still there. Pressing it can never make a second message, and it is the only way
 *     to learn that the first try did arrive.
 *   - closed, with words in the box or a refusal: the words stay to be copied, with no button.
 *   - closed, with nothing: no box.
 */
export function boxLook(draft: Draft, open: boolean): { shown: boolean; canType: boolean; button: boolean; kept: boolean; notConfirmed: boolean } {
  if (open) return { shown: true, canType: !draft.sending, button: true, kept: false, notConfirmed: draft.notKnown };
  if (draft.notKnown) return { shown: true, canType: false, button: true, kept: false, notConfirmed: true };
  const something = draft.words !== "" || draft.refused !== null;
  return { shown: something, canType: false, button: false, kept: something, notConfirmed: false };
}

// ---------------------------------------------------------------------------
// One question at a time (decision 7)
// ---------------------------------------------------------------------------

/**
 * Whose turn it is to ask the server on a conversation's screen. One reading at a time: the next
 * one begins only when the last one has ended, so a slow connection gets its answers. A press
 * (Send, the switch, Block) has its own answer, which no reading can replace: a reading that was
 * begun before a press is thrown away, none begins while a press is under way, and a fresh one is
 * asked after it. Leaving the screen throws away whatever reading was on its way.
 */
export class Turns {
  private reading = false;
  private pressing = false;
  private mark = 0;

  /** A reading wants to begin. Gives back the mark to hand in with its answer, or null when it must not begin now. */
  beginReading(): number | null {
    if (this.reading || this.pressing) return null;
    this.reading = true;
    return this.mark;
  }

  /** A reading's answer is in. True when it may be used: no press began, and the screen was not left, since it was asked. */
  endReading(mark: number): boolean {
    if (mark !== this.mark) return false;
    this.reading = false;
    return true;
  }

  /** A press wants to begin. False while another press is under way. A reading that is on its way no longer counts. */
  beginPress(): boolean {
    if (this.pressing) return false;
    this.pressing = true;
    this.reading = false;
    this.mark++;
    return true;
  }

  endPress(): void {
    this.pressing = false;
  }

  /** The screen was left, or the app went to the back: a reading on its way no longer counts. */
  leave(): void {
    this.reading = false;
    this.mark++;
  }
}

// ---------------------------------------------------------------------------
// "Shown" (decision 8), and where "Done" leads after a report (decision 14)
// ---------------------------------------------------------------------------

/**
 * The stretch to report to the server as shown, or null. Only what the server said may be
 * reported, only once it stands on a screen that is in front in an app that is in front, and only
 * if it reaches further than what this screen has reported already.
 */
export function shownToReport(shown: AppConversation["shown"], front: { screen: boolean; app: boolean }, reportedUpTo: number): { from: number; to: number } | null {
  if (!shown || !front.screen || !front.app) return null;
  return shown.to > reportedUpTo ? { from: shown.from, to: shown.to } : null;
}

/**
 * Where "Done" leads after a report, and after a report's receipt. From a call: to that call's
 * results, where it can still be rated. From a request or a host's page: Home. From a message:
 * back to the conversation if it can still be read; otherwise to Messages if the app has that
 * place right now; otherwise Home.
 */
export function afterReport(place: "call" | "booking" | "profile" | "message" | "video" | "textpost", conversation: { readable: boolean; messagesOn: boolean }): "results" | "conversation" | "messages" | "home" {
  if (place === "call") return "results";
  if (place !== "message") return "home";
  return conversation.readable ? "conversation" : conversation.messagesOn ? "messages" : "home";
}

/** How a report names a message: its conversation and its number. And the other way round, for the report form. */
export const messagePlaceText = (conversationId: string, number: number): string => `${conversationId}/${number}`;
export function messagePlace(value: unknown): { conversationId: string; number: number } | null {
  const match = typeof value === "string" ? /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([1-9][0-9]{0,8})$/i.exec(value) : null;
  return match ? { conversationId: match[1].toLowerCase(), number: Number(match[2]) } : null;
}
