/**
 * "Connect your YouTube" (plans/104-connect-your-youtube.md): the parts that are plain logic, so they
 * can be tested on their own. Where the host is sent, the signed note that remembers who started, the
 * settings, and reading Google's answers.
 *
 * The host signs in at Google and allows Connect to see her YouTube account. Google then says which
 * channel she signed in as. That one answer is all that is read: the channel's lasting number and its
 * @name. Connect asks for the right to read only, so it can never post, change or delete anything.
 */
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import { readNote, sameValue as sameNoteValue, writeNote } from "./login-note";

/** Where Google sends the host back to. Registered with Google, so it never changes with the request. */
export const YOUTUBE_RETURN_PATH = "/api/social/youtube/return";
/** The cookie that remembers who started a sign-in. Sent only to the return address. */
export const YOUTUBE_COOKIE = "connect_youtube_login";
export const YOUTUBE_COOKIE_PATH = "/api/social/youtube";
/** How long a host has to finish at Google. */
export const YOUTUBE_LOGIN_MINUTES = 10;

/** The one permission asked for. Google's own words for it on its screen: "View your YouTube account". */
export const YOUTUBE_SCOPE = "https://www.googleapis.com/auth/youtube.readonly";

export type YouTubeSettings = {
  clientId: string;
  clientSecret: string;
  /** The one return address, built from the site's own setting and never from a request. */
  returnUrl: string;
  /** Signs the cookie that remembers who started. */
  signingSecret: string;
};

/**
 * The settings, or null while "Connect your YouTube" is switched off.
 *
 * It is on only when the founder has set `YOUTUBE_SIGN_IN` to "on", the two keys of "Sign in with Google"
 * are there (the same ones are used), and the site's own address is a plain https address. Google also
 * accepts http for "localhost", so a try on one's own computer works too.
 *
 * The switch is a setting of its own because the keys alone say nothing: before it can work, the founder
 * has to add the return address and the permission at Google (the plan lists the steps).
 */
export function youtubeSettings(): YouTubeSettings | null {
  if (process.env.YOUTUBE_SIGN_IN?.trim().toLowerCase() !== "on") return null;
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const signingSecret = process.env.BETTER_AUTH_SECRET;
  const site = (process.env.PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").trim().replace(/\/$/, "");
  if (!clientId || !clientSecret || !signingSecret || !site) return null;
  let address: URL;
  try {
    address = new URL(site);
  } catch {
    return null;
  }
  const ownComputer = address.protocol === "http:" && (address.hostname === "localhost" || address.hostname === "127.0.0.1");
  // Each part is looked at by itself, so "https://CONNECT.EXAMPLE" or ":443" at the end still count.
  if ((address.protocol !== "https:" && !ownComputer) || address.username || address.password || address.pathname !== "/" || address.search || address.hash) return null;
  // Built from the tidied address. This exact address is the one to register with Google.
  return { clientId, clientSecret, returnUrl: `${address.origin}${YOUTUBE_RETURN_PATH}`, signingSecret };
}

/** True while a YouTube channel is proven by signing in at Google (and no longer with a code). */
export function youtubeSignInOn(): boolean {
  return youtubeSettings() !== null;
}

/**
 * The address at Google the host is sent to. `state` comes back to us unchanged.
 *
 * "select_account": Google always asks which account, and for a person with several channels, which
 * channel. Without it Google would quietly take the account the browser happens to be signed in to.
 * No lasting key is asked for ("online"): Connect gets one short-lived key and no way to get another.
 */
export function youtubeLoginUrl(input: { clientId: string; returnUrl: string; state: string }): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.returnUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", YOUTUBE_SCOPE);
  url.searchParams.set("access_type", "online");
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("state", input.state);
  return url.toString();
}

/** The cookie's value: the random value sent to Google, who started, and until when it counts, signed so that only this server can have written it. */
export function writeLoginNote(input: { state: string; userId: string; expiresAt: Date }, secret: string): string {
  return writeNote("youtube-login", input, secret);
}

/** Reads the cookie's value. Null when it was not written by us, was changed, or is out of date. */
export function readLoginNote(note: string | undefined, secret: string, now: Date): { state: string; userId: string } | null {
  return readNote("youtube-login", note, secret, now);
}

/** True when two values are the same, compared without giving away where they differ. */
export const sameValue = sameNoteValue;

/** True when the permission is among those Google says were given (Google lists them with spaces between). More are allowed. */
export function hasScope(given: unknown): boolean {
  return typeof given === "string" && given.split(/\s+/).includes(YOUTUBE_SCOPE);
}

function parsed(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Why a sign-in was not finished, as one of a fixed list of short reasons. These, and nothing Google
 * wrote itself, are what is ever written to the log.
 */
export type YouTubeProblem = "no answer" | "an answer that could not be read" | "the code was not accepted" | "permission missing" | "the key was not accepted" | "no channel number";

/**
 * Google's answers that mean our own set-up is the problem: our keys, the return address, the permission, YouTube's
 * service not switched on for our project at Google, or our project's daily allowance used up. Never about the host.
 */
const OURS_AT_TOKEN = ["invalid_client", "unauthorized_client", "invalid_scope", "redirect_uri_mismatch"] as const;
const SERVICE_OFF = ["accessNotConfigured", "SERVICE_DISABLED"];
const ALLOWANCE = ["quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded", "userRateLimitExceeded"];
export type YouTubeRefusal = (typeof OURS_AT_TOKEN)[number] | "service_off" | "allowance_used_up";

export type TokenAnswer = { kind: "key"; accessToken: string } | { kind: "refused"; reason: YouTubeRefusal } | { kind: "failed"; reason: YouTubeProblem };

/** Reads Google's answer to "swap this one-time code for a key". */
export function readTokenAnswer(body: string): TokenAnswer {
  const answer = parsed(body);
  if (!answer) return { kind: "failed", reason: "an answer that could not be read" };
  if (answer.error !== undefined) {
    const ours = OURS_AT_TOKEN.find((reason) => reason === answer.error);
    // Anything else (a code Google will not take a second time, one that ran out) is not about our set-up.
    return ours ? { kind: "refused", reason: ours } : { kind: "failed", reason: "the code was not accepted" };
  }
  if (typeof answer.access_token !== "string" || answer.access_token.length === 0) return { kind: "failed", reason: "an answer that could not be read" };
  // Google lets a person untick a permission on its screen: a key without ours is of no use.
  if (!hasScope(answer.scope)) return { kind: "failed", reason: "permission missing" };
  return { kind: "key", accessToken: answer.access_token };
}

/** A channel's @name as Connect can keep it (src/lib/profiles/social.ts), before it is put in small letters. */
const CHANNEL_NAME = /^[A-Za-z0-9._-]{3,30}$/;

export type ChannelAnswer =
  | { kind: "channel"; channelId: string; username: string }
  /** The Google account she signed in with has no YouTube channel. */
  | { kind: "no_channel" }
  /** The channel is hers, but its @name is one Connect cannot keep (letters of another alphabet, or none at all). */
  | { kind: "no_name" }
  | { kind: "refused"; reason: YouTubeRefusal }
  | { kind: "failed"; reason: YouTubeProblem };

/**
 * Reads Google's answer to "the channel this key was given for". Google answers with the one channel the
 * person chose on its screen. The channel's title is a display name and is never used as the name.
 */
export function readChannelAnswer(body: string): ChannelAnswer {
  const answer = parsed(body);
  if (!answer) return { kind: "failed", reason: "an answer that could not be read" };
  if (answer.error !== undefined) {
    const error = answer.error as { code?: unknown; errors?: unknown; status?: unknown } | null;
    const reasons = (error && typeof error === "object" && Array.isArray(error.errors) ? error.errors : [])
      .map((entry) => (entry && typeof entry === "object" ? (entry as { reason?: unknown }).reason : undefined))
      .filter((reason): reason is string => typeof reason === "string");
    if (reasons.some((reason) => SERVICE_OFF.includes(reason))) return { kind: "refused", reason: "service_off" };
    if (reasons.some((reason) => ALLOWANCE.includes(reason))) return { kind: "refused", reason: "allowance_used_up" };
    // Google's own way of saying that this Google account has no YouTube channel.
    if (reasons.includes("youtubeSignupRequired")) return { kind: "no_channel" };
    return { kind: "failed", reason: reasons.includes("insufficientPermissions") ? "permission missing" : "the key was not accepted" };
  }
  if (answer.items === undefined || (Array.isArray(answer.items) && answer.items.length === 0)) return { kind: "no_channel" };
  // Exactly one channel is expected. More than one would leave it open which is meant, so none is taken.
  if (!Array.isArray(answer.items) || answer.items.length !== 1) return { kind: "failed", reason: "an answer that could not be read" };
  const channel = answer.items[0] as { id?: unknown; snippet?: { customUrl?: unknown } } | null;
  if (!channel || typeof channel !== "object") return { kind: "failed", reason: "an answer that could not be read" };
  if (typeof channel.id !== "string" || !YOUTUBE_CHANNEL.test(channel.id)) return { kind: "failed", reason: "no channel number" };
  const handle = channel.snippet && typeof channel.snippet === "object" ? channel.snippet.customUrl : undefined;
  // Only a value that starts with "@" is the channel's @name. Google can also put an older kind of address of the
  // channel here, without the "@": that is not its @name, and may be another channel's @name today.
  const username = typeof handle === "string" && handle.startsWith("@") ? handle.slice(1) : "";
  if (!CHANNEL_NAME.test(username)) return { kind: "no_name" };
  return { kind: "channel", channelId: channel.id, username };
}

// ---------------------------------------------------------------------------
// The requests to Google. Our secret travels in the body of a request and the key in a header,
// never in an address.
// ---------------------------------------------------------------------------

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CHANNEL_URL = "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true";
/** How long a request may take, waiting for the answer and reading it. */
const TIME_LIMIT_MS = 8_000;

/** One request to Google and the text of its answer, or null when there was none. Never throws. */
export type YouTubeSend = (url: string, request: { method: "GET" | "POST"; headers?: Record<string, string>; body?: string }) => Promise<string | null>;

/** A fresh request, with a time limit, that follows no redirect and is not tried again. */
const send: YouTubeSend = async (url, request) => {
  try {
    const answer = await fetch(url, { ...request, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIME_LIMIT_MS) });
    return await answer.text();
  } catch {
    return null;
  }
};

export type YouTubeChannel = ChannelAnswer;
export type YouTubeLookup = (code: string, settings: YouTubeSettings) => Promise<YouTubeChannel>;

/**
 * Swaps the one-time code for a short-lived key and asks once which channel it was given for. The key stays
 * inside this function: it is written nowhere, and it stops working by itself within the hour.
 *
 * The key is not handed back to Google to be cancelled, as TikTok's is. At Google, cancelling a key takes back
 * everything the person has allowed this app, "Sign in with Google" included, since both use the same keys of
 * ours: she would be asked to allow that again at her next sign-in to Connect.
 */
export async function youtubeChannelFor(code: string, settings: YouTubeSettings, transport: YouTubeSend = send): Promise<YouTubeChannel> {
  const swapped = await transport(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: settings.clientId, client_secret: settings.clientSecret, code, grant_type: "authorization_code", redirect_uri: settings.returnUrl }).toString(),
  });
  if (swapped === null) return { kind: "failed", reason: "no answer" };
  const token = readTokenAnswer(swapped);
  if (token.kind !== "key") return token;
  const asked = await transport(CHANNEL_URL, { method: "GET", headers: { authorization: `Bearer ${token.accessToken}` } });
  return asked === null ? { kind: "failed", reason: "no answer" } : readChannelAnswer(asked);
}
