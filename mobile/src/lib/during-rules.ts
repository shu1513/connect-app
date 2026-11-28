/**
 * The plain logic of what happens during a call in the app (plans/45-phone-apps/09b-during-the-call.md):
 * what the camera and the microphone do when the app leaves the front and comes back, when the
 * phone shows the notice of a call under way, the notes about connection quality that wait to be
 * sent, and the lines of the chat. Plain logic with no phone in it, so it can be tested on its own.
 *
 * Nothing here is about money or time: those are the server's (see `AppMoreTime` in the shapes of
 * its answers).
 */

// --- The app leaves the front, and comes back (decisions 1 and 2) ---------------------------------

/**
 * Whether the app is at the front, by what the phone says about it ("active", "inactive",
 * "background"). Only "active" counts: with the phone locked, another app in front, or (on an
 * iPhone) something of the phone's own drawn over the app, the call is not on the person's screen.
 */
export function isAtFront(state: string): boolean {
  return state === "active";
}

/** Kept while the app is not at the front: whether the person had the camera on when it left (their own last choice). Null while the app is at the front. */
export type Away = { cameraWasOn: boolean } | null;

/**
 * What to do with the camera and the microphone, looked at whenever the app moves to or from the
 * front and whenever one of the two goes on or off.
 *
 * Not at the front: the sound goes on, the camera goes off. Nobody is on camera without the call
 * on their screen. What is kept is the person's own last choice for the camera (`cameraWanted`:
 * what they entered with, then each press), not what the video kit says at that instant: someone
 * who presses "camera off" and locks the phone at once must not find it on again. (A camera that
 * only comes on after the app has left, because entering the call finished behind another app,
 * is switched off too.)
 *
 * Back at the front: the camera comes on again only if the person had it on. And the microphone comes
 * on again if the person had it on and the phone dropped it meanwhile (a phone call took it, say):
 * `microphoneWanted` is the person's own last choice, so a microphone they muted stays muted.
 */
export function whenAppMoves(away: Away, now: { atFront: boolean; cameraOn: boolean; cameraWanted: boolean; microphoneOn: boolean; microphoneWanted: boolean }): { away: Away; camera: "off" | "on" | "leave"; microphone: "on" | "leave" } {
  if (!now.atFront) return { away: away ?? { cameraWasOn: now.cameraWanted }, camera: now.cameraOn ? "off" : "leave", microphone: "leave" };
  if (away === null) return { away: null, camera: "leave", microphone: "leave" };
  return { away: null, camera: away.cameraWasOn && !now.cameraOn ? "on" : "leave", microphone: now.microphoneWanted && !now.microphoneOn ? "on" : "leave" };
}

/**
 * Whether the phone shows the notice of a call under way while the person is in one. Only an
 * Android phone needs it: it is what lets the sound go on with the app not at the front. It is a
 * notice "of the microphone kind", which the phone only allows an app that may use the
 * microphone: without that there is none (and such a person cannot be heard anyway).
 */
export function wantsCallNotice(phone: { platform: string; microphoneAllowed: boolean }): boolean {
  return phone.platform === "android" && phone.microphoneAllowed;
}

/**
 * Whether the app asks the phone to allow notices, as the person enters a call. Only where the
 * phone asks at all (Android 13 and later, which is version 33), only while it is not allowed,
 * and only once for as long as the app is open: after a "no" the call goes on without the notice
 * being seen, and the app does not ask again and again.
 */
export function asksForNotices(phone: { platform: string; version: number; allowed: boolean; askedSinceOpened: boolean }): boolean {
  return phone.platform === "android" && phone.version >= 33 && !phone.allowed && !phone.askedSinceOpened;
}

// --- Notes about connection quality (decision 3) --------------------------------------------------

/** One note, as the server takes it: about whom, the video service's grade in its own word, when (by the server's clock), and its number within this connection. */
export type QualityNote = { about: "me" | "other"; grade: string; seenAt: number; seq: number };

/** Notes that could not be delivered are kept for the next try, up to this many (the website's call screen keeps as many). */
export const KEEP_NOTES_AT_MOST = 300;

/** The notes that wait, with one more: the oldest goes when there are too many. */
export function withNote(queue: QualityNote[], note: QualityNote): QualityNote[] {
  return [...queue, note].slice(-KEEP_NOTES_AT_MOST);
}

/** The next sending: at most `perBatch` of the oldest notes, and what stays waiting. */
export function nextBatch(queue: QualityNote[], perBatch: number): { batch: QualityNote[]; rest: QualityNote[] } {
  const size = Math.max(1, Math.floor(perBatch));
  return { batch: queue.slice(0, size), rest: queue.slice(size) };
}

/** A sending that did not arrive is put back in front, to go again with the next one. (The server counts a note once however often it arrives.) */
export function putBack(queue: QualityNote[], batch: QualityNote[]): QualityNote[] {
  return [...batch, ...queue].slice(-KEEP_NOTES_AT_MOST);
}

/**
 * A name for one connection of this person to a room; the notes are numbered within it. Not a
 * secret, only a name: letters and digits, of a length the server takes (8 to 40).
 */
export function newConnectionId(random: () => number = Math.random, now: number = Date.now()): string {
  const part = () => Math.floor(random() * 36 ** 6).toString(36).padStart(6, "0");
  return `c${now.toString(36)}${part()}${part()}`.slice(0, 40);
}

// --- The chat (decision 5) --------------------------------------------------------------------------

/** One line of the chat as the screen draws it. */
export type ChatLine = { key: string; who: string; mine: boolean; text: string };

/**
 * The chat's lines from what the video kit holds, in the order they came: who wrote each ("You",
 * or the other person by the name this person knows them by) and what.
 */
export function chatLines(messages: readonly { id?: string; timestamp: number; message: string; from?: { isLocal?: boolean } | null }[], names: { you: string; other: string }): ChatLine[] {
  return messages.map((message, index) => {
    const mine = message.from?.isLocal === true;
    return { key: `${message.id ?? message.timestamp}-${index}`, who: mine ? names.you : names.other, mine, text: message.message };
  });
}

/** Whether something came from the other person since the chat was last looked at (`seen`: how many lines there were then). */
export function hasNewChat(lines: readonly ChatLine[], seen: number): boolean {
  return lines.slice(seen).some((line) => !line.mine);
}

/** What is sent of what was typed: nothing for only spaces. */
export function chatText(typed: string): string | null {
  const text = typed.trim();
  return text === "" ? null : text;
}
