/**
 * What a notification on a phone says (plans/45-phone-apps/12-notifications.md, decision 4): for
 * each kind a title and one sentence that give nothing away on a locked screen. No name, no
 * amount, no reason and no note is ever part of one; the name and the rest are shown once the
 * app is open and the server has been asked. Plain words with no database, so they can be tested
 * on their own. A kind is added here together with the place that writes it.
 */

/** The kinds of notification there are. Each is written at one fixed list of places (phone-notices.ts). */
export const NOTICE_KINDS = ["now_request"] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

export function isNoticeKind(value: unknown): value is NoticeKind {
  return typeof value === "string" && (NOTICE_KINDS as readonly string[]).includes(value);
}

/** Android's two channels, made by the app when it starts: a notification that names a channel the phone does not have is not shown. */
export const NOTICE_CHANNELS = { urgent: "calls-now", ordinary: "your-calls" } as const;

/** Connect's own sound for someone asking for a call now: the file the app carries, named with its extension as iPhone wants it. */
export const NOW_SOUND = "call_now.wav";

type Words = {
  title: string;
  body: string;
  /** Rings through on a locked phone: only someone asking for a call now. */
  urgent: boolean;
};

const WORDS: Record<NoticeKind, Words> = {
  now_request: { title: "Connect", body: "Someone is asking for a call now.", urgent: true },
};

/** The words of a kind. The same for every person and every event of that kind. */
export function noticeWords(kind: NoticeKind): Words {
  return WORDS[kind];
}

/** What the app says when a touched notification is no longer the signed-in person's, or is over: nothing of what it was. */
export const NOTICE_OVER = "That notification is no longer open.";
