/**
 * The plain logic of the connection check before a call
 * (plans/45-phone-apps/09c-the-connection-check.md): whether the phone is on Wi-Fi. Plain logic
 * with no phone in it, so it can be tested on its own.
 *
 * The judging is not here. It is the website's own rule file, read as it is and never copied
 * (decision 2): what the phone measured becomes an answer by the very rule the browser uses. The
 * sentences come from the one words file the website's test box reads too: the app carries its two
 * areas, "connection" and "connection-terms" (./words.ts), and a screen asks for them with
 * `useWords` in the language in effect (plans/171, part 4, piece 4j). `appCheckSaid` fills in the
 * three that name the app or speak of the camera.
 */
export { answerFor, figuresFrom, readingFrom, type Answer, type Reading } from "../../../src/lib/connection/answer";
export { appCheckSaid } from "../../../src/lib/connection/words";

/**
 * Whether the phone says it is on Wi-Fi (or on a cable), by the phone's own word for its
 * connection ("WIFI", "CELLULAR", "VPN", "UNKNOWN", …). Anything else is taken to be mobile data,
 * also when the phone cannot tell (behind a VPN it does not say what is underneath): then the
 * sentence about mobile data is shown before the person starts a check (decision 5).
 */
export function onWifi(type: string | null | undefined): boolean {
  return type === "WIFI" || type === "ETHERNET";
}
