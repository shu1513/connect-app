/**
 * The one way the app asks the server anything (plans/45-phone-apps/02-the-frame.md). No screen
 * talks to the server on its own: every request goes through here, which adds what the app says
 * about itself and the sign-in, sends it to our own server only, and reads the door's answer.
 *
 * The app keeps nothing to send later. A request that cannot be sent now is told to the person
 * as such; a booking or a payment is never made "when the connection is back".
 */
// Expo's own fetch, named outright: it is the one that can be told not to follow a redirect, on both kinds of phone.
import { fetch } from "expo/fetch";
import { addressFor, APP_HEADER, appHeader, KEEP_HEADER, readAnswer, SIGN_IN_HEADER, type Answer } from "./api-rules";
import { languageNow, phoneLanguages, wordsNow } from "./language";
import { LANGUAGE_HEADER } from "../../../src/lib/app-door/rules";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { say } from "../../../src/lib/home/say";
import { APP_VERSION, PLAIN_HTTP_ALLOWED, PLATFORM, SERVER } from "./config";

/** Said when a file was to be sent and nobody is signed in any more. Nothing was sent. */
const signedOut = (): string => wordsNow("app").nothingSent;
/** Said when the phone could not read its own kept sign-in. Nothing was sent. */
const notRead = (): string => wordsNow("app").phoneWrong;
/** Said when nothing came back, in the language in effect at that moment (plans/171). */
export const unreachable = (): string => say(wordsNow("app").unreachable, { app: APP_NAME }, languageNow());

/** How long the app waits for the server before saying it cannot be reached. */
const WAIT_MS = 15_000;
/** The same for a picture that is being sent, which the server also has checked before it answers. */
const UPLOAD_WAIT_MS = 90_000;

/**
 * Where the kept sign-in comes from. The sign-in itself is part 03's (better-auth's kit keeps it in
 * the phone's secure store); until it is set, the app asks as nobody.
 */
let signIn: () => Promise<string | null> = async () => null;
export function signInComesFrom(source: () => Promise<string | null>): void {
  signIn = source;
}

/** What `send` hands back: the server's answer as it came, or why nothing came. */
type Sent = { response: Awaited<ReturnType<typeof fetch>>; done: () => void } | { failed: string; signedOut?: true };

/**
 * Sends one request to an address of the door, and nothing anywhere else. The caller reads the
 * answer and then calls `done` (the time limit covers the reading too).
 */
async function send(path: string, options: { method?: "GET" | "POST"; body?: unknown; /** A body sent exactly as it is (a file form), with its own kind. */ raw?: { bytes: Uint8Array; kind: string }; /** The server may take long over this one (it fetches or checks a picture before it answers). */ slow?: boolean; accept: string }): Promise<Sent> {
  const address = addressFor(SERVER, path, { plain: PLAIN_HTTP_ALLOWED });
  if (!address) return { failed: unreachable() };

  // With every request: what the app is, and the languages its phone is set to (plans/171). The server answers in
  // the person's own choice, else the first of those that is open, else English.
  const headers: Record<string, string> = { [APP_HEADER]: appHeader(PLATFORM, APP_VERSION), [LANGUAGE_HEADER]: phoneLanguages(), accept: options.accept };
  // The sign-in goes in the app's own header. The server never reads a cookie at these addresses.
  // If the phone cannot read what it keeps, nothing is sent: asking as nobody would be answered as
  // nobody, and the app would take a signed-in person for signed out.
  let kept: string | null;
  try {
    kept = await signIn();
  } catch {
    return { failed: notRead() };
  }
  if (kept) headers[SIGN_IN_HEADER] = kept;
  // A person's file never leaves the phone as nobody's: with no sign-in to send along (it went away while the
  // picture was being chosen), nothing is sent at all.
  if (options.raw && !kept) return { failed: signedOut(), signedOut: true };
  if (options.raw) headers["content-type"] = options.raw.kind;
  else if (options.body !== undefined) headers["content-type"] = "application/json";

  const stop = new AbortController();
  // A picture takes longer to send than a few words.
  const timer = setTimeout(() => stop.abort(), options.raw || options.slow ? UPLOAD_WAIT_MS : WAIT_MS);
  try {
    const response = await fetch(address, {
      method: options.method ?? (options.body !== undefined || options.raw ? "POST" : "GET"),
      headers,
      // (Expo's sender takes plain bytes as they are; its type only names the kinds a browser's does.)
      body: options.raw ? (options.raw.bytes as unknown as BodyInit) : options.body !== undefined ? JSON.stringify(options.body) : undefined,
      // The sign-in is handed over above, by this code alone. Nothing the phone keeps by itself is added.
      credentials: "omit",
      // The door never sends the app on to another address. If something on the way does, the
      // request stops there: followed, it would carry the sign-in to wherever it pointed.
      redirect: "error",
      signal: stop.signal,
    });
    return { response, done: () => clearTimeout(timer) };
  } catch {
    clearTimeout(timer);
    return { failed: unreachable() };
  }
}

export async function ask<T>(path: string, options: { method?: "GET" | "POST"; body?: unknown; /** The server may take as long over this as over a picture that is sent. */ slow?: boolean } = {}): Promise<Answer<T>> {
  const sent = await send(path, { ...options, accept: "application/json" });
  if ("failed" in sent) return { ok: false, code: "unreachable", message: sent.failed };
  try {
    const body: unknown = await sent.response.json().catch(() => null);
    return readAnswer<T>(sent.response.status, body, unreachable());
  } catch {
    return { ok: false, code: "unreachable", message: unreachable() };
  } finally {
    sent.done();
  }
}

/**
 * Sends a file form (one picture) to an address of the door, and reads its answer like any other.
 * The form is put together by the caller (`pictureForm`); it goes out with the app's own headers
 * and sign-in, to our own server only, as everything else does.
 */
export async function askWithFile<T>(path: string, form: { bytes: Uint8Array; kind: string }): Promise<Answer<T>> {
  const sent = await send(path, { raw: form, accept: "application/json" });
  if ("failed" in sent) return { ok: false, code: sent.signedOut ? "not_signed_in" : "unreachable", message: sent.failed };
  try {
    const body: unknown = await sent.response.json().catch(() => null);
    return readAnswer<T>(sent.response.status, body, unreachable());
  } catch {
    return { ok: false, code: "unreachable", message: unreachable() };
  } finally {
    sent.done();
  }
}

/**
 * Sends something nothing waits on (the call screen's notes about connection quality), and says only
 * whether it arrived: true when the server answered, whatever it answered, since what it will not
 * take now it will not take later either; false when it could not be reached or stumbled itself,
 * so the same thing can be sent again.
 */
export async function tell(path: string, body: unknown): Promise<boolean> {
  const sent = await send(path, { body, accept: "application/json" });
  if ("failed" in sent) return false;
  // (Whatever came back is read to its end, so that nothing of the request stays open; it says nothing that is used.)
  await sent.response.text().catch(() => "");
  sent.done();
  return sent.response.status < 500;
}

/**
 * A picture from the door (a person's photo), as its bytes, with how long the app may keep it in
 * its memory (0: not at all). Null for every "no", whatever the reason: the door answers them all the same.
 */
export async function askForPicture(path: string): Promise<{ bytes: Uint8Array; keepSeconds: number } | null> {
  const sent = await send(path, { accept: "image/jpeg" });
  if ("failed" in sent) return null;
  try {
    if (sent.response.status !== 200 || !String(sent.response.headers.get("content-type")).startsWith("image/jpeg")) return null;
    const bytes = new Uint8Array(await sent.response.arrayBuffer());
    // How long the app itself may keep it, in its memory: said by the server in a header of its own. (The answer
    // always says "do not store", so nothing on the way and nothing of the phone's own keeps it.)
    const keep = Number(sent.response.headers.get(KEEP_HEADER) ?? 0);
    return { bytes, keepSeconds: Number.isFinite(keep) && keep > 0 ? keep : 0 };
  } catch {
    return null;
  } finally {
    sent.done();
  }
}
