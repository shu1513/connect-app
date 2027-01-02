/**
 * "Connect my YouTube" (plans/104-connect-your-youtube.md): starting the sign-in and finishing it. A host
 * signs in at Google and allows Connect to see her YouTube account, Google tells us which channel that is,
 * and the channel is confirmed for her. Connect never sees her Google password. The key Google gives us is
 * used once and never kept; our secret travels in the body of a request and the key in a header, never in
 * an address.
 *
 * Switched off until the founder sets it on (src/lib/profiles/youtube.ts): then nothing is asked of Google
 * and nothing is saved.
 */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { channelSaidYesFor } from "@/lib/customer-videos/shown";
import { toldAtConfirm } from "@/lib/posts/views";
import { switches } from "@/lib/safety/switches";
import { confirmSocialByLogin, noteRefusedSignIn, ProfileError } from "./profiles";
import { hasScope, readLoginNote, sameValue, YOUTUBE_LOGIN_MINUTES, youtubeChannelFor, youtubeLoginUrl, writeLoginNote, type YouTubeLookup, type YouTubeSettings } from "./youtube";
import { APP_NAME } from "@/lib/home/app-name";
import { lookAtChannelNow } from "./public-video";
import { ACCOUNTS_WORDS } from "@/lib/home/accounts-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/** The network by its own name, which no language changes. */
const NETWORK = "YouTube";
/** These four in English, for the check script; a person is told them in the return page's language (below). */
export const YOUTUBE_OFF = say(ACCOUNTS_WORDS.off, { network: NETWORK }, "en");
export const YOUTUBE_NOT_ALLOWED = ACCOUNTS_WORDS.channelNotShared;
export const YOUTUBE_NO_CHANNEL = ACCOUNTS_WORDS.noChannel;
export const YOUTUBE_NO_NAME = say(ACCOUNTS_WORDS.noName, { app: APP_NAME }, "en");

/** Where to send the host, and the note to keep in their browser until they come back. */
export function startYouTubeLogin(input: { userId: string; now: Date; settings: YouTubeSettings }): { url: string; note: string; maxAgeSeconds: number } {
  const state = randomBytes(24).toString("base64url");
  const expiresAt = new Date(input.now.getTime() + YOUTUBE_LOGIN_MINUTES * 60_000);
  return {
    url: youtubeLoginUrl({ clientId: input.settings.clientId, returnUrl: input.settings.returnUrl, state }),
    note: writeLoginNote({ state, userId: input.userId, expiresAt }, input.settings.signingSecret),
    maxAgeSeconds: YOUTUBE_LOGIN_MINUTES * 60,
  };
}

/**
 * The host is back from Google. Returns the message to show them on the Hosting page; the channel is
 * confirmed only when every check passes. The caller has already removed the cookie. Nothing Google sent
 * is looked at before our own note, the value and the person have been checked.
 */
export async function finishYouTubeLogin(input: {
  settings: YouTubeSettings | null;
  /** What Google put in the address: a one-time code, our value and the permissions given, or an error. */
  code: string | null;
  state: string | null;
  scopes: string | null;
  refused: boolean;
  /** The cookie's value. */
  note: string | undefined;
  /** The person logged in to Connect right now. */
  userId: string;
  now: Date;
  /**
   * For someone with no host profile, who connected from the photo part of the Account page: nothing is said when
   * the account was connected (plans/129-customers-connect-accounts.md). They see it there, with its button.
   */
  quiet?: boolean;
  /** Only the check script passes this, to pretend Google's side. */
  channelFor?: YouTubeLookup;
  /**
   * The reader's language (plans/171, piece 3e): the return page's own, which it works out as every page does. What
   * is returned is said in it. English when left out, as the check scripts read it.
   */
  language?: Language;
}): Promise<string> {
  const language = input.language ?? ENGLISH;
  const said = words(language, "accounts");
  const NOT_FINISHED = say(said.notConnected, { network: NETWORK }, language);
  if (!input.settings) return say(said.off, { network: NETWORK }, language);
  const started = readLoginNote(input.note, input.settings.signingSecret, input.now);
  // The same person who started, with the value we gave them. This is what stops one person's
  // channel from being attached to another person's Connect account.
  if (!started || !input.state || !sameValue(started.state, input.state) || started.userId !== input.userId) return NOT_FINISHED;
  if (input.refused || !input.code) return say(said.saidNo, { network: NETWORK }, language);
  // Google names the permissions it gave in the address, though no rule makes it. When it does and ours is not
  // among them, she is told at once. When it names none, the answer that comes with the key decides
  // (`readTokenAnswer`): no channel is ever read with a key that lacks the permission.
  if (input.scopes !== null && !hasScope(input.scopes)) return said.channelNotShared;

  const [person] = await db.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId));
  if (!person || person.pausedAt || person.closedAt) return NOT_FINISHED;

  const found = await (input.channelFor ?? youtubeChannelFor)(input.code, input.settings).catch(() => ({ kind: "failed", reason: "no answer" }) as const);
  if (found.kind === "refused") {
    // Google did not accept our own set-up: the founder's page says so.
    console.error(`[youtube] sign-in not finished: our own set-up was refused (${found.reason})`);
    await noteRefusedSignIn(input.userId, "youtube", input.now).catch(() => undefined);
    return say(said.tryLater, { network: NETWORK }, language);
  }
  if (found.kind === "failed") {
    console.error(`[youtube] sign-in not finished: ${found.reason}`);
    // (What Google's side reports is a fixed English reason of our own reading; the person is told a sentence looked up for it.)
    return found.reason === "permission missing" ? said.channelNotShared : NOT_FINISHED;
  }
  if (found.kind === "no_channel") return said.noChannel;
  if (found.kind === "no_name") return say(said.noName, { app: APP_NAME }, language);
  try {
    const { nameKey } = await confirmSocialByLogin({ userId: input.userId, network: "youtube", accountId: found.channelId, username: found.username, now: input.now });
    // Her YouTube name is shown to other people once her channel has a public video (plans/136-host-intro-video.md,
    // rule 12): looked at right now, so that a channel with videos is shown from the first moment. Nothing waits on
    // the answer being a yes, and a look that fails is made again by the helper. (Not with a pretended Google.)
    if (!input.channelFor) await lookAtChannelNow(input.userId, { now: input.now }).catch(() => undefined);
    // Her new videos are shown from this moment, when the founder has switched that on: she is told in the same message.
    // (The founder's switch is asked here too: her own slide can still stand on "on" from a time when posts were on.)
    // Whether they are is what `toldAtConfirm` answers; the sentence that says both is one sentence of this file's own area.
    const videos = await switches()
      .then((now) => (now.postsNetworks.includes("youtube") ? toldAtConfirm(input.userId, "confirmed", "youtube", "website") : ""))
      .catch(() => "");
    if (input.quiet) return "";
    if (videos !== "") return say(said.nowConfirmedWithVideos, { network: NETWORK, name: nameKey, app: APP_NAME }, language);
    // With no posts, the channel's newest videos are still shown to the hosts the person books from this moment
    // (plans/205-one-videos-slide.md: on by default), and they are told so. Asked of what was just written: someone
    // who signed in again with a channel they had switched off is told nothing of the kind.
    const booked = await channelSaidYesFor(input.userId).catch(() => null);
    return say(booked ? said.nowConfirmedBooked : said.nowConfirmed, { network: NETWORK, name: nameKey }, language);
  } catch (error) {
    if (error instanceof ProfileError) return refusalSaid(error, language);
    console.error("[youtube] the confirmed channel could not be saved");
    return NOT_FINISHED;
  }
}
