/**
 * What a notification on a phone says (plans/45-phone-apps/12-notifications.md, decision 4): for
 * each kind a title and one sentence that give nothing away on a locked screen. No name, no
 * amount, no reason and no note is ever part of one; the name and the rest are shown once the
 * app is open and the server has been asked. Plain words with no database, so they can be tested
 * on their own. A kind is added here together with the place that writes it.
 *
 * The sentences stand in the area "phone-notice" (`PHONE_NOTICE`; another language's are in
 * `src/words/<language>/phone-notice.json`), for the server only: the apps never carry it. A notification is
 * written in the language of the ACCOUNT it goes to, at the moment it is sent
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 11, piece 5l): the row keeps the event, never
 * the words. `noticeWords` picks the sentence from the words it is handed (`NoticeSaid`), and from the English ones
 * when handed none. The title is the app's name in every language.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { PHONE_NOTICE_APP_WORDS, type PhoneNoticeAppWords } from "@/lib/home/phone-notice-app-words";
import { say } from "@/lib/home/say";

/** The kinds of notification there are. Each is written at one fixed list of places (phone-notices.ts). */

export const NOTICE_KINDS = ["now_request", "requests_waiting", "request_expiring", "request_answered", "reminder", "card_failed", "refund_asked", "refund_answered", "refund_decided", "membership_needs_you", "connect_wrote", "kept_booked", "new_message", "check_in", "host_available"] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

export function isNoticeKind(value: unknown): value is NoticeKind {
  return typeof value === "string" && (NOTICE_KINDS as readonly string[]).includes(value);
}

/**
 * Android's channels, made by the app when it starts: a notification that names a channel the phone does not have is
 * not shown. "messages" is for a new message from a host or a customer alone, so a person can quieten it by itself
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 19).
 */
export const NOTICE_CHANNELS = { urgent: "calls-now", ordinary: "your-calls", messages: "messages" } as const;

/** Connect's own sound for someone asking for a call now: the file the app carries, named with its extension as iPhone wants it. */
export const NOW_SOUND = "call_now.wav";

type Words = {
  title: string;
  body: string;
  /** Rings through on a locked phone: only someone asking for a call now. */
  urgent: boolean;
  /** Android's channel, for a kind that has one of its own. Without it: "urgent" for an urgent kind, "ordinary" for the rest. */
  channel?: (typeof NOTICE_CHANNELS)[keyof typeof NOTICE_CHANNELS];
};

/**
 * The sentences, one for each kind, three more for a reminder that says which it is, one for a time that opened,
 * and what the app shows once a "… has written to you" was touched. Sentences only. `{app}`: the app's name.
 *
 * "Someone is asking for a call now." is not here: the apps say it too, so it stands in their area
 * (`PHONE_NOTICE_APP_WORDS.askingNow`) and is read from there. Nothing here names a tip, a contribution or a project.
 */
export const PHONE_NOTICE = {
  /** To a host: one or more new requests wait for her answer. */
  requestsWaiting: "You have a new request for a call.",
  /** To a host: the time to answer a request is nearly over. */
  requestExpiring: "A request for a call runs out soon.",
  /** To a customer. Whether the answer is a yes is said in the app, not on a locked screen. */
  requestAnswered: "Your request for a call has an answer.",
  /** A reminder of a call that does not say which of the three it is. */
  reminder: "You have a call coming up.",
  /** A reminder a day before a call. */
  reminderDay: "You have a call tomorrow.",
  /** A reminder before a call. "Soon", not "in an hour": it is sent any time between 60 and 30 minutes before the start (the founder, 16 December 2026). */
  reminderHour: "You have a call soon.",
  /** The room of a call can be entered. */
  reminderOpen: "The room for your call is open.",
  /** To a customer: the card for a call did not go through, or a call now is still to be paid for. */
  cardFailed: "Your card needs your attention for one of your calls.",
  /** To a host: a customer asked for a refund. */
  refundAsked: "A refund was asked for after one of your calls.",
  /** To a customer: their refund request was answered. */
  refundAnswered: "Your refund request has an answer.",
  /** To a host: the app answered a request by itself (plans/77-bad-connection-refund.md). She is told, though nothing waits for her. */
  refundDecided: "A refund request on one of your calls was decided by {app}'s app.",
  /** To a member. Which of the three it is (a payment, resuming, an offer to answer) is said in the app. */
  membershipNeedsYou: "A membership of yours needs your attention.",
  /** Beside a message from the app. What the message is about is never said here: it is read in the email, or on the website. */
  connectWrote: "{app} has written to you.",
  /** A time opened that the person asked to be told about (plans/149). Who, and when, is said in the app: no name on a locked screen. */
  timeOpened: "A time you asked about has opened.",
  /** To a host: the person she kept a time for has booked it (plans/45-phone-apps/15b, decision 7). Who, and when, is said in the app. */
  keptBooked: "A time you kept was booked.",
  /** A host or a customer wrote (plans/45-phone-apps/17b-messages-between-two-people.md, decision 19). Who wrote, and what, is never said here. */
  newMessage: "You have a new message.",
  /** To a host: a reminder to check in with someone has come due (plans/158-check-in.md). With whom is said in the app: no name on a locked screen. */
  checkIn: "You have a reminder.",
  /** To someone who asked to be told about a host (plans/160): she is available now, inside the hours they marked. Who is said in the app: no name on a locked screen. */
  hostAvailable: "A host you asked about is available now.",
  /** What the app says once a "… has written to you" was touched: the apps have no screen for these messages. */
  wroteOpened: "{app} has written to you. The message is in your email, and on your Messages page on the website.",
} as const;
export type PhoneNoticeWords = typeof PHONE_NOTICE;

/**
 * The words a notification is written from, in one language: the server's own sentences, the one it shares with
 * the apps, and the language they are in (a blank is filled by that language's rules).
 */
export type NoticeSaid = { notice: PhoneNoticeWords; app: Pick<PhoneNoticeAppWords, "askingNow">; language: Language };

/** The English words: what every notification said before there were languages, to the letter. */
export const ENGLISH_NOTICE: NoticeSaid = { notice: PHONE_NOTICE, app: PHONE_NOTICE_APP_WORDS, language: ENGLISH };

/** What is not words: whether a kind rings through on a locked phone, and Android's channel for a kind that has one of its own. */
const HOW: Record<NoticeKind, Pick<Words, "urgent" | "channel">> = {
  now_request: { urgent: true },
  requests_waiting: { urgent: false },
  request_expiring: { urgent: false },
  request_answered: { urgent: false },
  reminder: { urgent: false },
  card_failed: { urgent: false },
  refund_asked: { urgent: false },
  refund_answered: { urgent: false },
  refund_decided: { urgent: false },
  membership_needs_you: { urgent: false },
  connect_wrote: { urgent: false },
  kept_booked: { urgent: false },
  new_message: { urgent: false, channel: NOTICE_CHANNELS.messages },
  check_in: { urgent: false },
  host_available: { urgent: false },
};

/** The sentence of a kind, filled in. The same for every person and every event of that kind. */
function sentenceOf(kind: NoticeKind, said: NoticeSaid): string {
  const { notice, language } = said;
  switch (kind) {
    case "now_request":
      return said.app.askingNow;
    case "requests_waiting":
      return notice.requestsWaiting;
    case "request_expiring":
      return notice.requestExpiring;
    case "request_answered":
      return notice.requestAnswered;
    case "reminder":
      return notice.reminder;
    case "card_failed":
      return notice.cardFailed;
    case "refund_asked":
      return notice.refundAsked;
    case "refund_answered":
      return notice.refundAnswered;
    case "refund_decided":
      return say(notice.refundDecided, { app: APP_NAME }, language);
    case "membership_needs_you":
      return notice.membershipNeedsYou;
    case "connect_wrote":
      return say(notice.connectWrote, { app: APP_NAME }, language);
    case "kept_booked":
      return notice.keptBooked;
    case "new_message":
      return notice.newMessage;
    case "check_in":
      return notice.checkIn;
    case "host_available":
      return notice.hostAvailable;
  }
}

/**
 * A new message's alert is not looked at for this long after the message was saved. A person who
 * has the conversation open has been shown the message by then and gets no alert; and of a few
 * messages written quickly one after another, only the newest is handed over. It makes for fewer
 * alerts; it does not promise exactly one.
 */
export const MESSAGE_ALERT_WAIT_MS = 10_000;

/**
 * The few messages "From Connect" that also make a notification (decision 2a), each for a host and
 * each about a call: a bank dispute that waits for her choice, money she owes back (the notice, and
 * our answer to her objection), and a collection Connect started for her. And two for the person a
 * host keeps a time for (part 15b): "a time was kept for you" and "it is no longer kept". Those two
 * lead somewhere in the app (the kept time itself, the host's page); the others say where to read. And one for the
 * person a host proposed other times to (plans/131-propose-all-free-times.md), and one for the host when that person
 * answers "None of these work"; and two for a booked call: it moved to another time, and nobody chose from the
 * times in time (plans/131, part 2). Those four lead to the proposal's own screen in the app (part 3). And one for a
 * person who asked to be told when a host has a time open (plans/149-tell-me-when-a-time-opens.md): it leads to her page.
 */
export const WROTE_CAUSES = ["dispute_choice", "debt", "collection", "kept", "kept_removed", "proposed", "proposal_none", "call_moved", "proposal_ran_out", "time_opened"] as const;
export type WroteCause = (typeof WROTE_CAUSES)[number];

/**
 * What the app says once such a notification was touched: the apps have no screen for these messages. `said`: the
 * words of the person who touched it, as the door answers them; English without.
 */
export const wroteOpened = (said: NoticeSaid = ENGLISH_NOTICE): string => say(said.notice.wroteOpened, { app: APP_NAME }, said.language);

/** A reminder says which of the three it is: a day before, an hour before, and "the room is open". */
export const REMINDER_VARIANTS = ["day", "hour", "open"] as const;
const isReminderVariant = (variant: string | null): variant is (typeof REMINDER_VARIANTS)[number] => (REMINDER_VARIANTS as readonly (string | null)[]).includes(variant);
/** The sentence of each of the three. */
const reminderSentence = (variant: (typeof REMINDER_VARIANTS)[number], notice: PhoneNoticeWords): string => (variant === "day" ? notice.reminderDay : variant === "hour" ? notice.reminderHour : notice.reminderOpen);

/**
 * The words of a kind (and, for a reminder, of which reminder). The same for every person and every event of that
 * kind. `said`: the words of the account the notification goes to (phone-notices.ts reads them at the moment it is
 * sent); English without, as a check script asks.
 */
export function noticeWords(kind: NoticeKind, variant: string | null = null, said: NoticeSaid = ENGLISH_NOTICE): Words {
  const body = kind === "reminder" && isReminderVariant(variant) ? reminderSentence(variant, said.notice) : kind === "connect_wrote" && variant === "time_opened" ? said.notice.timeOpened : sentenceOf(kind, said);
  return { title: APP_NAME, body, ...HOW[kind] };
}

/**
 * What the app says when a touched notification is no longer the signed-in person's, or is over: nothing of what it
 * was. The apps say it by themselves, in their own language, so the sentence stands in their area; the server
 * answers such a touch with "not found" and no words.
 */
export const NOTICE_OVER = PHONE_NOTICE_APP_WORDS.over;
