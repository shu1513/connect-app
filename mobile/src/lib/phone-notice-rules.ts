/**
 * Notifications on this phone: the parts that can be decided without the phone itself
 * (plans/45-phone-apps/12-notifications.md, decisions 6 and 8, and the third piece of "As built").
 *
 * The app holds no rule about what a notification is about: a notification carries only an id of
 * its own, and the server says where a touched one leads. What is here is the phone's own
 * housekeeping: which registration it keeps, when it may ask for permission, and how the server's
 * answer becomes a screen.
 */
import type { AppNoticeOpened } from "../../../src/lib/app-door/types";
import { APP_NAME } from "../../../src/lib/home/app-name";

/** Android's channels. The names are the server's (src/lib/notifications/phone-words.ts): a notification that names a channel the phone does not have is not shown. "messages" is for a new message alone, so a person can quieten it by itself. */
export const CHANNELS = { urgent: "calls-now", ordinary: "your-calls", messages: "messages" } as const;

/** Connect's own sound for someone asking for a call now, as the app carries it (mobile/assets/sounds). */
export const NOW_SOUND = "call_now.wav";

/** The one sentence before the phone itself asks (decision 6). */
export const WHY = {
  host: `Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when someone asks you for a call, and when a call is about to start.`,
  customer: `Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when your request is answered, and when your call is about to start.`,
  /** After a person's first message sent from the app, if they were never asked (plans/45-phone-apps/17b-messages-between-two-people.md, decision 19). */
  writer: `Your phone will now ask whether ${APP_NAME} may send you notifications. They tell you when you have a new message, and when a call is about to start.`,
} as const;

/** Said when a touched notification leads nowhere any more. Nothing of what it was. */
export const OVER = "That notification is no longer open.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
/** A bank dispute's number is not in the form of the other screens' numbers: letters, digits and underscores, as the server takes it. */
const DISPUTE_ID = /^[A-Za-z0-9_]{5,80}$/;
export const isDisputeId = (value: unknown): value is string => typeof value === "string" && DISPUTE_ID.test(value);

/**
 * This phone's registration, as the phone keeps it: its id, the address it was registered with,
 * and whose it is. The phone makes the id up and writes this down BEFORE it asks the server, so
 * that it can always name what it may have registered. `confirmed`: the server has answered.
 * `ending`: that person has signed out here (or somebody else signed in) and the server has not
 * been told yet.
 */
export type KeptPhone = { phone: string; address: string; userId: string; confirmed: boolean; ending: boolean };

export function isKeptPhone(value: unknown): value is KeptPhone {
  if (typeof value !== "object" || value === null) return false;
  const kept = value as Record<string, unknown>;
  return isUuid(kept.phone) && typeof kept.address === "string" && kept.address !== "" && typeof kept.userId === "string" && kept.userId !== "" && typeof kept.confirmed === "boolean" && typeof kept.ending === "boolean";
}

/** An id of the phone's own making: for a registration, and for a test build's made-up address (a real address is the outside service's own). */
export function makeId(random: () => number = Math.random): string {
  const hex = (length: number) => Array.from({ length }, () => "0123456789abcdef"[Math.floor(random() * 16) % 16]).join("");
  return `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;
}

/**
 * What the phone does about its registration once the server has said who is signed in:
 *   "end"       the kept one is someone else's, or nobody's any more: the server is told to stop sending to it;
 *   "register"  somebody is signed in, the phone allows notifications, and nothing is registered for them, or
 *               the server never answered the last try (it is asked again, under the same id);
 *   "nothing"   all is as it should be (also: signed in, and the phone does not allow notifications).
 * After an "end" that went through, the question is put again (the new person may need a "register").
 */
export function nextStep(kept: KeptPhone | null, me: string | null, allowed: boolean): "end" | "register" | "nothing" {
  if (kept && (kept.ending || kept.userId !== me)) return "end";
  if ((!kept || !kept.confirmed) && me !== null && allowed) return "register";
  return "nothing";
}

/**
 * What the phone keeps once this person's sign-in on it has been replaced by a fresh one (they
 * chose a new password, plans/45-phone-apps/18-the-account-page.md): the same address, as a new
 * registration that is not confirmed yet, so that the next step registers the phone in the fresh
 * sign-in. The server sends a notification only to a phone whose registration names a sign-in
 * that still stands, and the old one is gone.
 *
 * It gets an id of its own (`freshId`, made up by the phone and written down before the server is
 * asked, as for a first registration). The old id is taken on the server, by the registration
 * that is ending: sent again, the server would make up another one, and if that answer were lost
 * the phone could no longer name its own registration.
 *
 * Null when there is nothing of this person's to renew: no registration, somebody else's, or one
 * that is ending.
 */
export function afterFreshSignIn(kept: KeptPhone | null, me: string, freshId: string): KeptPhone | null {
  if (!kept || kept.userId !== me || kept.ending) return null;
  return { ...kept, phone: freshId, confirmed: false };
}

/**
 * May the app ask the phone for permission now? Once only: after that the answer is the
 * person's, and the phone's own settings are where it is changed (decision 6). The camera
 * check's "Join" and the two moments of decision 6 share this one memory.
 */
export function mayAsk(phone: { granted: boolean; canAskAgain: boolean; askedBefore: boolean }): boolean {
  return !phone.granted && phone.canAskAgain && !phone.askedBefore;
}

/** The notice's own id that a notification carries, or null (a notification the app made itself for a test may carry none). */
export function noticeIdOf(data: unknown): string | null {
  const id = typeof data === "object" && data !== null ? (data as Record<string, unknown>).notice : null;
  return isUuid(id) ? id.toLowerCase() : null;
}

const WITH_ID = ["booking", "call", "results", "membership", "owed", "conversation", "proposal"];
const isHandle = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(value);

/** Whether the server's answer about a touched notification is whole. Anything else is treated as "leads nowhere". */
export function isNoticeOpened(value: unknown): value is AppNoticeOpened {
  if (typeof value !== "object" || value === null) return false;
  const opened = value as Record<string, unknown>;
  if (opened.screen === "now" || opened.screen === "requests" || opened.screen === "home") return true;
  if (opened.screen === "wrote") return typeof opened.words === "string" && opened.words !== "";
  // A host's page, and a time she keeps for this person on it: a handle of plain letters, and the kept time's id.
  if (opened.screen === "host") return isHandle(opened.handle);
  if (opened.screen === "kept") return isHandle(opened.handle) && isUuid(opened.id);
  // A bank dispute that waits for her choice: the dispute's own number.
  if (opened.screen === "dispute") return isDisputeId(opened.id);
  // Her reminder to check in (plans/158): the person's mark, as the People screen is sent it.
  if (opened.screen === "people") return typeof opened.key === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(opened.key);
  return typeof opened.screen === "string" && WITH_ID.includes(opened.screen) && isUuid(opened.id);
}

/** Where the server's answer leads in the app: a screen that asks the server itself, or one sentence to show. */
export type Leads =
  | { to: "/now" | "/requests" | "/" }
  | { to: "/bookings/[id]" | "/calls/[id]" | "/memberships/[id]" | "/hosting/owed/[id]" | "/hosting/disputes/[id]" | "/conversations/[id]" | "/proposals/[id]"; id: string }
  | { to: "/results"; call: string }
  | { to: "/h/[handle]"; handle: string }
  | { to: "/book/[handle]"; handle: string; kept: string }
  | { to: "/contacts"; person: string }
  | { words: string };

export function leadsTo(opened: AppNoticeOpened): Leads {
  switch (opened.screen) {
    case "now":
      return { to: "/now" };
    case "requests":
      return { to: "/requests" };
    case "booking":
      return { to: "/bookings/[id]", id: opened.id };
    case "call":
      return { to: "/calls/[id]", id: opened.id };
    case "results":
      return { to: "/results", call: opened.id };
    case "membership":
      return { to: "/memberships/[id]", id: opened.id };
    case "wrote":
      return { words: opened.words };
    case "owed":
      // Money she owes back: the screen of that one take-back.
      return { to: "/hosting/owed/[id]", id: opened.id };
    case "dispute":
      // A bank dispute that waits for her choice: the screen of that one dispute.
      return { to: "/hosting/disputes/[id]", id: opened.id };
    case "host":
      return { to: "/h/[handle]", handle: opened.handle };
    case "kept":
      return { to: "/book/[handle]", handle: opened.handle, kept: opened.id };
    case "conversation":
      // A new message: the conversation's own screen, which asks the server itself.
      return { to: "/conversations/[id]", id: opened.id };
    case "proposal":
      // Times that were proposed (plans/131): the proposal's own screen, which says how it stands.
      return { to: "/proposals/[id]", id: opened.id };
    case "people":
      // Her reminder to check in (plans/158): "People you have talked to", at that person, with her notes open.
      return { to: "/contacts", person: opened.key };
    case "home":
      // A reminder about nobody or about several people (plans/159): the home screen, where its row is.
      return { to: "/" };
  }
}

/**
 * Is this notification, as the phone shows it, the urgent kind (someone asking for a call now)?
 * On an iPhone it is the one marked "time sensitive"; on Android the one in the urgent channel
 * (named by the outside service's message, or by the app itself for one it made).
 */
export function isUrgent(notification: { request: { content: object; trigger: unknown } }): boolean {
  const content = notification.request.content as { interruptionLevel?: unknown };
  if (content.interruptionLevel === "timeSensitive") return true;
  const trigger = (notification.request.trigger ?? {}) as { channelId?: unknown; remoteMessage?: { notification?: { channelId?: unknown } | null } | null };
  return trigger.channelId === CHANNELS.urgent || trigger.remoteMessage?.notification?.channelId === CHANNELS.urgent;
}
