/**
 * The plain logic of the call's own screen and of the report form in the app
 * (plans/45-phone-apps/09-the-call.md): checking the server's answers before a screen reads them,
 * and the clock line. Plain logic with no phone in it, so it can be tested on its own.
 */
import type { Language } from "../../../src/lib/home/languages";
import { clockLineSaid, leftEndsSaid, type ClockKind, type RoomWords } from "../../../src/lib/home/room-words";
import type { AppBlocked, AppIdChoice, AppReportPicture, AppCallLive, AppConnectionPass, AppEnded, AppEndedScreen, AppMoreTime, AppMoreTimeAnswered, AppMoreTimeAsked, AppPass, AppReportForm, AppReportSent, AppRoom } from "../../../src/lib/app-door/types";
import { isId } from "./book-rules";
import { isRating } from "./results-rules";
import { messagePlace } from "./conversation-rules";
import { dateLocaleNow } from "./date-locale";
import { clockWords } from "./home-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;

/** Every sentence the call's screen says. A screen is only shown when all of them came. */
export const ROOM_WORD_NAMES = [
  "check", "join", "joining", "allow", "startsIn", "timeLeft", "endsIn", "ended", "results", "oneMoment", "disconnected", "takenOver", "takenOverSmall", "useThisPhone",
  "endNow", "endNowSure", "endNowSureEarly", "endNowYes", "endNowNo", "ending", "endFailed", "tryAgain", "notJoined", "left", "otherCameraOff", "sharing", "reconnecting", "joinAgain",
  "cameraWhy", "microphoneWhy", "cameraRefused", "microphoneRefused", "openSettings", "cameraOn", "cameraOff", "microphoneOn", "microphoneOff", "turnCamera", "loudspeaker", "earpiece",
  "leave", "youLeft", "backToCall",
  // Part 09b: time that was added, the notice of a call under way (Android), and the chat.
  "timeAdded", "noticeTitle", "noticeText", "noticeWhy", "chat", "chatNew", "chatEmpty", "chatWrite", "chatSend", "chatClose", "chatYou", "chatNotSent",
] as const;

/** Whether an answer really is what the call's screen needs before anyone enters. */
export function isRoom(data: unknown): data is AppRoom {
  if (!isThing(data) || !isId(data.id) || !(data.role === "customer" || data.role === "host") || !isText(data.other) || data.other.trim() === "") return false;
  if (!isMoment(data.startsAt) || !isMoment(data.endsAt) || !isMoment(data.opensAt) || !isMoment(data.serverNow) || typeof data.ready !== "boolean") return false;
  if (!isCount(data.watchSeconds) || !isCount(data.askEverySeconds) || !isCount(data.countdownSeconds)) return false;
  if (!isThing(data.quality) || !isCount(data.quality.confirmEverySeconds) || !isCount(data.quality.sendEverySeconds) || !isCount(data.quality.perBatch)) return false;
  if (data.about !== null && !(isThing(data.about) && isText(data.about.title) && isText(data.about.text))) return false;
  const words = data.words;
  // (`microphoneNeeded`: plans/153, part 3. A server from before it sends none; one that sends it, sends a sentence.)
  if (isThing(words) && words.microphoneNeeded !== undefined && !(isText(words.microphoneNeeded) && words.microphoneNeeded !== "")) return false;
  return isThing(words) && ROOM_WORD_NAMES.every((name) => isText(words[name]) && words[name] !== "");
}

/**
 * Whether an answer really is an entry pass: a pass, and the address of a video service reached
 * over a locked connection (`wss://`). The app hands its camera and microphone to nothing else.
 */
export function isPass(data: unknown, options: { plain?: boolean } = {}): data is AppPass {
  return isThing(data) && isMoment(data.endsAt) && isMoment(data.serverNow) && typeof data.otherCame === "boolean" && isCheckPass(data, options);
}

/**
 * Whether an answer really is the pass for a connection check (plans/45-phone-apps/09c-the-connection-check.md):
 * a pass, and the address of a video service, by the very rule of an entry pass. The check sends the camera's
 * picture, and the app hands that to nothing else here either.
 */
export function isCheckPass(data: unknown, options: { plain?: boolean } = {}): data is AppConnectionPass {
  if (!isThing(data) || !isText(data.token) || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(data.token)) return false;
  return isText(data.serverUrl) && (options.plain ? /^wss?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?\/?$/ : /^wss:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?\/?$/).test(data.serverUrl);
}

/** Whether an answer really says where a call stands. What it says about more time is either nothing, or whole. */
export function isLive(data: unknown): data is AppCallLive {
  if (!isThing(data) || !isMoment(data.endsAt) || !isMoment(data.serverNow) || typeof data.cancelled !== "boolean" || typeof data.safetyEnded !== "boolean") return false;
  return data.moreTime === null || isMoreTime(data.moreTime);
}

/**
 * Whether what the server says about more time is whole (plans/45-phone-apps/09b-during-the-call.md, decision 4):
 * every sentence there, every choice with its words and with what goes back when it is pressed. The screen
 * shows a price or a way of paying only as the server wrote it, so nothing half-read is shown.
 */
export function isMoreTime(data: unknown): data is AppMoreTime {
  const said = (value: unknown): value is string => isText(value) && value.trim() !== "";
  if (!isThing(data) || !(data.words === null || said(data.words))) return false;
  const { ask, answer } = data;
  if (ask !== null) {
    if (!isThing(ask) || !said(ask.title) || !said(ask.small) || !Array.isArray(ask.choices)) return false;
    const whole = (choice: unknown) => {
      if (!isThing(choice) || !isCount(choice.minutes) || !Number.isInteger(choice.minutes) || !said(choice.label) || !said(choice.busy)) return false;
      const shown = choice.shown;
      // How the server said it would be paid: handed back with the press exactly as it came.
      return shown === null || (isThing(shown) && (shown.paidFrom === "membership" || (shown.paidFrom === "card" && typeof shown.priceCents === "number" && Number.isFinite(shown.priceCents))));
    };
    if (!ask.choices.every(whole)) return false;
    // "Other", a number the customer types: every number that can be asked for, each as whole as a quick choice.
    // (An answer that does not speak of it at all offers none: the screen then shows the quick choices only.)
    const other = ask.other;
    if (other !== null && other !== undefined) {
      if (!isThing(other) || !said(other.label) || !said(other.fieldLabel) || !said(other.ask) || !said(other.range) || !Array.isArray(other.choices) || !other.choices.every(whole)) return false;
    }
  }
  if (answer !== null) {
    if (!isThing(answer) || !isId(answer.id) || !said(answer.words) || !(answer.accept === null || said(answer.accept)) || !said(answer.decline)) return false;
  }
  return true;
}

/** Whether an answer really says that a request for more time was written. */
export function isMoreTimeAsked(data: unknown): data is AppMoreTimeAsked {
  return isThing(data) && (data.state === "waiting" || data.state === "checking");
}

/** Whether an answer really says what became of a request the host answered. */
export function isMoreTimeAnswered(data: unknown): data is AppMoreTimeAnswered {
  return isThing(data) && (data.answer === "accepted" || data.answer === "declined");
}

export function isEnded(data: unknown): data is AppEnded {
  // (`ended: false`: nothing was ended, because the other person is not in the call.)
  return isThing(data) && (data.ended === false || (data.ended === true && typeof data.closed === "boolean"));
}

/** Whether an answer really is the screen after "End call now": the lines, and the three choices with what each does. */
export function isEndedScreen(data: unknown): data is AppEndedScreen {
  const said = (value: unknown): value is string => isText(value) && value.trim() !== "";
  if (!isThing(data) || !said(data.title) || !said(data.what)) return false;
  if (!Array.isArray(data.lines) || !data.lines.every(said)) return false;
  const { report, block, neither } = data;
  if (!isThing(report) || !said(report.label) || !said(report.what) || !(report.money === null || said(report.money))) return false;
  if (!isThing(block) || !said(block.label) || !said(block.what) || typeof block.done !== "boolean" || !said(block.doneWords) || !said(block.sure) || !said(block.yes) || !said(block.no)) return false;
  if (!isThing(neither) || !said(neither.label) || !said(neither.what)) return false;
  // The stars on this screen (plans/125): to be given, or seconds away. A server from before it sends none.
  const { stars } = data;
  if (!(stars === undefined || stars === null || (isThing(stars) && (stars.state === "soon" || (stars.state === "open" && isRating(stars)))))) return false;
  // That the call can still be rated, when it can; and the words of the way to its results, always.
  return (data.rate === null || said(data.rate)) && said(data.results);
}

/** Whether an answer really says that "Block" went through. */
export function isBlocked(data: unknown): data is AppBlocked {
  return isThing(data) && isText(data.notice) && data.notice.trim() !== "";
}

/** Whether an answer really is the report form, with the parts the screen reads. */
export function isReportForm(data: unknown): data is AppReportForm {
  if (!isThing(data) || !isText(data.title) || !(data.stopped === null || isText(data.stopped)) || !isText(data.words)) return false;
  // A form opened from a message names no rules page (null); every other form has the sentence with its link, whole.
  if (data.rules !== null && (!isThing(data.rules) || !isText(data.rules.before) || !isText(data.rules.link) || !isText(data.rules.after))) return false;
  if (!isText(data.what) || !isText(data.choose) || !isText(data.more) || !isCount(data.textMax) || !isText(data.send) || !isText(data.danger)) return false;
  return Array.isArray(data.reasons) && data.reasons.length > 0 && data.reasons.every((reason) => isThing(reason) && isText(reason.key) && reason.key !== "" && isText(reason.label));
}

/** The picture button of the report form (plans/203, part C), whole, or none: a form from before it, or one that takes no picture. */
export function formPictureOf(data: AppReportForm): NonNullable<AppReportForm["picture"]> | null {
  const picture: unknown = (data as { picture?: unknown }).picture;
  if (!isThing(picture) || ![picture.add, picture.change, picture.wrongKind, picture.tooLarge].every((words) => isText(words) && words.trim() !== "")) return null;
  if (!isCount(picture.maxBytes) || picture.maxBytes <= 0 || !Array.isArray(picture.noReasons) || !picture.noReasons.every(isText)) return null;
  return { add: picture.add as string, change: picture.change as string, wrongKind: picture.wrongKind as string, tooLarge: picture.tooLarge as string, maxBytes: picture.maxBytes, noReasons: picture.noReasons };
}
/** Why a chosen picture cannot be sent with the report, in the form's own sentence; null for one that can. `kind`: what its first bytes say it is. */
export function pictureRefusal(rules: NonNullable<AppReportForm["picture"]>, kind: string | null, bytes: number): string | null {
  return kind === null ? rules.wrongKind : bytes > rules.maxBytes ? rules.tooLarge : null;
}
/** Where the app sends the picture chosen on the form: the report's own upload address, and nothing else. */
export function pictureUploadOf(data: AppReportSent): { to: string; lost: string | null } | null {
  const picture: unknown = (data as { picture?: unknown }).picture;
  if (!isThing(picture) || !isText(picture.upload) || !/^\/api\/app\/report\/saved\/[0-9]{1,12}\/picture$/.test(picture.upload)) return null;
  return { to: picture.upload, lost: isText(picture.lost) && picture.lost.trim() !== "" ? picture.lost : null };
}
/** What the upload address said became of the picture. */
export function isReportPicture(data: unknown): data is AppReportPicture {
  return isThing(data) && isText(data.said) && data.said.trim() !== "" && typeof data.added === "boolean";
}
/** A host's ID choice (plans/203, part B), whole, or none. */
export function idChoiceOf(value: unknown): AppIdChoice | null {
  if (!isThing(value) || ![value.title, value.label, value.save].every((words) => isText(words) && words.trim() !== "")) return null;
  return { title: value.title as string, label: value.label as string, save: value.save as string };
}
export function isReportSent(data: unknown): data is AppReportSent {
  return isThing(data) && isText(data.notice) && data.notice.trim() !== "";
}

/**
 * The receipt that came with a thank-you, when the block that follows a report did not go through
 * cleanly: the report's number and the words of its "Block" button. Null when there is none, when
 * the server does not send one yet, and when it is not whole: then the sentence alone is shown, as before.
 */
/**
 * The button "Add a picture on the website" of a thank-you (plans/62-stand-in-hosts.md, part 2, decision 17), or
 * null: when the report takes no picture, when the server sent none, and when what it sent is not whole or does
 * not lead to a report's own page.
 */
export function pictureOf(data: AppReportSent): NonNullable<AppReportSent["picture"]> | null {
  const picture: unknown = (data as { picture?: unknown }).picture;
  if (!isThing(picture) || !isText(picture.button) || picture.button.trim() === "" || !isText(picture.href)) return null;
  return /^\/report\/saved\/[0-9]{1,12}$/.test(picture.href) ? { button: picture.button, href: picture.href } : null;
}

export function receiptOf(data: AppReportSent): NonNullable<AppReportSent["receipt"]> | null {
  const receipt: unknown = (data as { receipt?: unknown }).receipt;
  if (!isThing(receipt) || typeof receipt.reference !== "number" || !Number.isInteger(receipt.reference) || receipt.reference < 1) return null;
  if (!isText(receipt.words) || !isText(receipt.button) || receipt.button.trim() === "") return null;
  return { reference: receipt.reference, words: receipt.words, button: receipt.button };
}

/**
 * A call now that is paid for after the call (plans/85-call-now-pay-after.md): what the room's answer says about it,
 * or null for every other call, and when what came is not whole (the screen is then the one of a booked call).
 * `first` is not looked at here: `payAfterLine` reads it.
 */
export function roomPayAfter(room: AppRoom): { askSeconds: number; running: string; first: unknown; goneSeconds: number | null } | null {
  const sent: unknown = (room as { payAfter?: unknown }).payAfter;
  if (!isThing(sent) || !isCount(sent.askSeconds) || !isText(sent.running) || sent.running.trim() === "") return null;
  // `goneSeconds` (plans/151, part 4): the server ends such a call when one of the two has been out of it this long.
  // Not sent by a server from before that part: the call screen then keeps its two choices.
  return { askSeconds: sent.askSeconds, running: sent.running, first: sent.first ?? null, goneSeconds: isCount(sent.goneSeconds) ? sent.goneSeconds : null };
}

/**
 * In a call now, while the other person is out of it: the seconds until the call is over run down (plans/151,
 * part 4). The server ends the call; this only says when. The sentence is the website's own (`leftEndsSaid`,
 * src/lib/home/room-words.ts), from the app's own list in the language in effect (`said`; plans/171, piece 2l).
 */
export function leftEndsLine(said: { words: Pick<RoomWords, "leftEnds" | "leftGone">; language: Language }, other: string, goneSeconds: number, goneFor: number, endsIn: number | null = null): string {
  // (`endsIn`: the call's own countdown is running. The line never names a later moment than the call's end.)
  const seconds = Math.max(0, Math.min(Math.ceil(goneSeconds - goneFor), Math.floor(endsIn ?? Infinity)));
  // At zero only that they left: the server ends the call, and the screen never promises what it cannot do itself.
  return leftEndsSaid(said.words, other, seconds, said.language);
}

/** A sentence that holds times of day as moments (`{ clock }`), written out; null when it is not whole. `when` writes a moment as a time of day. */
export function clockSentence(parts: unknown, when: (iso: string) => string): string | null {
  if (!Array.isArray(parts) || parts.length === 0) return null;
  let out = "";
  for (const part of parts) {
    if (isText(part)) out += part;
    else if (isThing(part) && isMoment(part.clock)) out += when(part.clock);
    else return null;
  }
  return out.trim() === "" ? null : out;
}

/**
 * What stands under the clock of such a call, as the server said it (in the room's answer, or in "where the call
 * stands"): `line` while the countdown does not run, `countdown` beside the countdown. Null when the server said
 * nothing, or nothing whole.
 */
export function payAfterLine(sent: unknown, when: (iso: string) => string): { line: string; countdown: string | null } | null {
  if (!isThing(sent)) return null;
  const line = clockSentence(sent.line, when);
  if (line === null) return null;
  return { line, countdown: sent.countdown === null || sent.countdown === undefined ? null : clockSentence(sent.countdown, when) };
}

/** A moment as a time of day in the phone's own zone, written as the language in effect writes it (date-locale.ts): "1:58 PM". */
export function timeOfDay(iso: string): string {
  return new Date(iso).toLocaleTimeString(dateLocaleNow(), { hour: "numeric", minute: "2-digit" });
}

/** The end of a call that is paid for afterwards: whatever the server says, later or sooner (such a call's end moves both ways). */
export function saidEnd(known: number, said: string): number {
  const end = Date.parse(said);
  return Number.isFinite(end) ? end : known;
}

/** The call's end as the screen knows it: a later end said by the server is taken over; the end never moves back. */
export function laterEnd(known: number, said: string): number {
  const end = Date.parse(said);
  return Number.isFinite(end) && end > known ? end : known;
}

/**
 * After the connection to a call was lost, once the server has said where the call stands: whether the room must be
 * read again before the camera check is shown. Not when the call has really ended (cancelled, or ended for both
 * with the button): the screen says so itself, and leads on from there. Otherwise always: the person may have been
 * put out of the room (their account paused, say) while the call itself goes on, and what the screen read about
 * the room when it was opened ("ready") says nothing about now.
 */
export function readRoomAgainAfterLoss(live: { cancelled: boolean; safetyEnded: boolean }): boolean {
  return !live.cancelled && !live.safetyEnded;
}

/**
 * After "Join" was refused, by the refusal's code: whether it means that the room is no longer open to this person
 * as the screen believes, so that the room is read again before "Join" is offered once more. "not_valid": the
 * call's own reasons (not paid, over, the two may no longer act). "paused": this person's account. Not for calls
 * paused across Connect ("switched_off": the room itself is as it was), and not for the refusals that the opening
 * question answers (signed out, this copy too old).
 */
export function readRoomAgainAfterRefusal(code: string): boolean {
  return code === "not_valid" || code === "paused";
}

/**
 * Whether this is not the moment for the call's own screen, so that the call's page is shown in its place (it says
 * why, and leads back here when the room is open): the room has not opened yet, or the server's newest answer about
 * the room says that something stands in the way (unpaid, cancelled, over, or the call's two people may no longer
 * act). Never for someone who holds an entry pass: they are in the call.
 *
 * `live`: what the screen has learned by asking where the call stands (near its end, after a lost connection); null
 * if it never asked. The newest "not ready" wins also then: someone who left this screen and comes back (their pass
 * is gone) is not shown the camera check and "Join" for a room nobody can enter. One thing is kept: a call that is
 * over as far as this screen knows (its time is up, or the server said it was cancelled or ended) stays here. The
 * screen says "ended" itself, with the way on to what follows an ended call.
 */
export function notTheMoment(at: { ready: boolean; opensAt: number; now: number; endsAt: number | null; inCall: boolean; live: { cancelled: boolean; safetyEnded: boolean } | null }): boolean {
  if (at.inCall) return false;
  if (at.live === null) return !at.ready || at.now < at.opensAt;
  const over = at.live.cancelled || at.live.safetyEnded || (at.endsAt !== null && at.now >= at.endsAt);
  return !at.ready && !over;
}

/**
 * The clock line of a call, by the server's clock: until the start, the time left, and in the
 * last stretch the countdown (`last`, drawn large). `running`: a call that is paid for afterwards has no time left
 * to show, because none is fixed; outside the countdown its clock counts up ("This call has run for 12:34").
 * `words`: the app's own list (the area "room"), in the language in effect.
 */
export function clockLine(
  words: Pick<RoomWords, ClockKind>,
  at: { now: number; startsAt: number; endsAt: number; countdownSeconds: number; running?: boolean; reasonKnown?: boolean },
  language: Language,
): { text: string; last: boolean } {
  // One whole sentence, "Time left 12:34", from the app's own list (the area "room"; plans/171, piece 2l): a
  // language can then put the clock where it belongs.
  const line = (kind: ClockKind, seconds: number) => clockLineSaid(words, kind, clockWords(seconds), language);
  if (at.now < at.startsAt) return { text: line("startsIn", (at.startsAt - at.now) / 1000), last: false };
  const left = Math.max(0, (at.endsAt - at.now) / 1000);
  // A call that counts up never counts down without the reason beside it (plans/85, decision 7): while the server
  // has not said why the call ends (its answers are late, say), the clock goes on counting up.
  const last = left <= at.countdownSeconds && !(at.running && at.reasonKnown === false);
  if (at.running && !last) return { text: line("running", (at.now - at.startsAt) / 1000), last: false };
  return { text: line(last ? "endsIn" : "timeLeft", left), last };
}

/** Where the report form is opened from: exactly one of a call, a request, or a host's page. */
export function reportPlace(params: { call?: unknown; booking?: unknown; profile?: unknown; message?: unknown; video?: unknown; textpost?: unknown }): { place: "call" | "booking" | "profile" | "message" | "video" | "textpost"; id: string } | null {
  // Exactly one place may be named at all (a link that names two is not guessed at); then what names it must be real.
  // (A video is one of a host's videos shown as a post, plans/103: named by its post's id. So is one of her short text posts, plans/144.)
  const named = (["call", "booking", "profile", "message", "video", "textpost"] as const).filter((place) => params[place] !== undefined);
  if (named.length !== 1) return null;
  const place = named[0];
  const id = params[place];
  // A message is named by its conversation's id and its own number ("<id>/<number>").
  const real = place === "profile" ? typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id) : place === "message" ? messagePlace(id) !== null : isId(id);
  return real ? { place, id: id as string } : null;
}

// One's own small picture in a call (plans/113-call-screen-other-person-large.md, part 2).

export type PictureCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
/** Where one's own picture stands when a call begins. */
export const PICTURE_START: PictureCorner = "bottom-right";
/** How far down the screen the open chat begins (a share of the screen's height). */
export const CHAT_TOP_SHARE = 0.38;
/** The two sizes one's own picture can have. */
const PICTURE = { small: { width: 104, height: 152 }, big: { width: 156, height: 228 } };
/** The room between the picture and the screen's side, and between the picture and the band above or the buttons below. */
export const PICTURE_SIDE = 16;
const PICTURE_GAP = 12;

/**
 * A few sentences of the call screen are the app's own: the clock line, the name of the button that shows the
 * clock, the red button's two choices, and the small buttons on one's own picture. The app says them from its own
 * list (the area "room", src/lib/home/room-words.ts; `useWords("room")`), in the language in effect. The call
 * screen's other sentences are sent by the server, and the app refuses a call when one it expects is missing
 * (`isRoom`): a new name in that list would lock a newer app out of every call on an older server.
 */
/**
 * During the call the clock is out of sight until the countdown (plans/114-clock-out-of-sight.md): a small button
 * shows it, for this long.
 */
export const CLOCK_LOOK_SECONDS = 6;

/**
 * During the talk the buttons at the bottom and the band at the top are out of sight, so that the screen is the
 * two faces (plans/115-call-buttons-out-of-sight.md). A touch on the screen brings them for this long.
 */
export const CONTROLS_SECONDS = 5;

/** What one's own picture has to keep clear of: the band at the top, the buttons at the bottom, the open chat. */
export type PictureSpace = { /** The call screen's own size. */ width: number; height: number; /** How far down the band at the top reaches. */ top: number; /** How high the bar of buttons at the bottom is. */ bar: number; chatOpen: boolean };

/**
 * Where one's own picture stands and how large it is. It keeps clear of the band at the top and of the buttons at
 * the bottom; while the chat is open it stands above the chat, in the corner of the side it was on, and is made
 * smaller where the room above the chat is not enough. `left` and the corners' names are the screen's own sides in
 * every language: the call's picture does not turn where a language is read from the right (plans/171, part 6, rule 2).
 */
export function picturePlace(corner: PictureCorner, big: boolean, space: PictureSpace): { left: number; top: number; width: number; height: number; atTop: boolean; atLeft: boolean } {
  const floor = space.chatOpen ? space.height * CHAT_TOP_SHARE : space.height - space.bar;
  const room = Math.max(floor - space.top - 2 * PICTURE_GAP, 0);
  const full = big ? PICTURE.big : PICTURE.small;
  const height = Math.min(full.height, room);
  const width = Math.round((full.width * height) / full.height);
  const atTop = space.chatOpen || corner.startsWith("top");
  const atLeft = corner.endsWith("left");
  return { left: atLeft ? PICTURE_SIDE : space.width - PICTURE_SIDE - width, top: atTop ? space.top + PICTURE_GAP : floor - PICTURE_GAP - height, width, height, atTop, atLeft };
}

/**
 * The corner the picture settles in when the finger lets go: the one nearest to the picture's middle. While the chat
 * is open only the side can change (the picture is above the chat whatever its corner). The same where the room
 * between the band and the buttons is so low that the picture had to be made smaller: top and bottom are then one
 * place, and a drag to the side must not quietly turn "top" into "bottom".
 */
export function pictureCornerAfterDrag(corner: PictureCorner, big: boolean, space: PictureSpace, moved: { dx: number; dy: number }): PictureCorner {
  const from = picturePlace(corner, big, space);
  const side = from.left + from.width / 2 + moved.dx < space.width / 2 ? "left" : "right";
  const full = big ? PICTURE.big : PICTURE.small;
  if (space.chatOpen || from.height < full.height) return `${corner.startsWith("top") ? "top" : "bottom"}-${side}`;
  const middle = (space.top + space.height - space.bar) / 2;
  return `${from.top + from.height / 2 + moved.dy < middle ? "top" : "bottom"}-${side}`;
}

/** "Move to another corner": the next one, going round. While the chat is open: the other side. */
export function nextPictureCorner(corner: PictureCorner, chatOpen: boolean): PictureCorner {
  if (chatOpen) return `${corner.startsWith("top") ? "top" : "bottom"}-${corner.endsWith("left") ? "right" : "left"}`;
  const round: PictureCorner[] = ["bottom-right", "bottom-left", "top-left", "top-right"];
  return round[(round.indexOf(corner) + 1) % round.length];
}
