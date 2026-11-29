/**
 * The plain logic of the connection check before a call
 * (plans/45-phone-apps/09c-the-connection-check.md): whether the phone is on Wi-Fi, and whether a
 * check starts by itself. Plain logic with no phone in it, so it can be tested on its own.
 *
 * The judging is not here. It is the website's own rule file, read as it is and never copied
 * (decision 2): what the phone measured becomes an answer by the very rule the browser uses. The
 * sentences come from the one words file the website's test box reads too.
 */
export { answerFor, figuresFrom, readingFrom, WORDS, type Answer, type Reading } from "../../../src/lib/connection/answer";
export { APP_CHECK_WORDS, checkWords } from "../../../src/lib/connection/words";

/**
 * Whether the phone says it is on Wi-Fi (or on a cable), by the phone's own word for its
 * connection ("WIFI", "CELLULAR", "VPN", "UNKNOWN", …). Anything else is taken to be mobile data,
 * also when the phone cannot tell (behind a VPN it does not say what is underneath): then the
 * sentence about mobile data is shown, and nothing is used without the person pressing (decision 5).
 */
export function onWifi(type: string | null | undefined): boolean {
  return type === "WIFI" || type === "ETHERNET";
}

/** No check starts by itself within this long of the last one finishing (the website's test box waits as long). */
export const NOT_AGAIN_FOR_MS = 15 * 60_000;

/**
 * Whether the check on a call's screen starts by itself, once, as the website's does on a call's
 * page. Only on Wi-Fi: on any other connection the screen first says what the check uses, and the
 * person starts it. Only with the app at the front and the camera's picture there to send. Not
 * within 15 minutes of the last check finishing, and not on a call the person has already pressed
 * "Join" on (so not after dropping out and coming back). The two notes behind that are kept only
 * while the app is open, never on the server; without them a check would simply run again.
 */
export function startsByItself(at: { wifi: boolean; atFront: boolean; picture: boolean; lastFinishedAt: number | null; joined: boolean; now: number }): boolean {
  if (!at.wifi || !at.atFront || !at.picture || at.joined) return false;
  // (A note from the future, after the phone's clock was set back, counts as "recently" only for as long as it would have.)
  return at.lastFinishedAt === null || Math.abs(at.now - at.lastFinishedAt) >= NOT_AGAIN_FOR_MS;
}
