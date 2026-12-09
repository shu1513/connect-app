/**
 * The questions Connect asks a network with its own key or with none: an Instagram account's public profile
 * picture, through Meta's "Business Discovery" (professional accounts only; plans/29), and the one careful request
 * that the reading of a channel's public list of videos uses too (plans/105-posts-without-a-key.md).
 *
 * No account is proven in here any more (plans/106-sign-in-only.md): until then this file also read an account's
 * bio to look for a host's proof code, which is where its name comes from.
 *
 * Everything that can go wrong in here comes out as a plain result. A key travels in a header of the request,
 * never in its address, so nothing that writes an address down (this app's framework does, in some failures) can
 * ever hold a key. Nothing from an answer is passed on in an error or written to the log either.
 */

function parsed(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// Meta's own numbers. A failure is told apart by these, never by the kind of HTTP answer.
const META_KEY = [190, 102];
const META_TOO_OFTEN = [4, 17, 32, 613, 341, 80002];
/** "Cannot find User": seen for real on 15 November 2026 for a name that does not exist. */
const META_NO_USER = { code: 110, subcode: 2207013 };

type Failure =
  /** There is no account of that name that we can read (it may be a personal account). */
  | { kind: "no_account" }
  /** The network says we asked too often. */
  | { kind: "too_often"; code?: number }
  /** The network did not accept our own key or permission. Never about the host's account. */
  | { kind: "refused"; code?: number }
  /** Anything else: no connection, too slow, an answer we do not recognise. */
  | { kind: "unavailable"; code?: number };

/** What Meta's answer says went wrong, or null when it does not carry an error. The same for every question asked of Business Discovery. */
function metaFailure(answer: Record<string, unknown>): Failure | null {
  const error = answer.error as { code?: unknown; error_subcode?: unknown } | undefined;
  if (!error || typeof error !== "object") return null;
  const code = Number.isInteger(error.code) ? (error.code as number) : undefined;
  if (code === undefined) return { kind: "unavailable" };
  if (code === META_NO_USER.code && error.error_subcode === META_NO_USER.subcode) return { kind: "no_account" };
  if (META_KEY.includes(code) || code === 10 || (code >= 200 && code <= 299)) return { kind: "refused", code };
  if (META_TOO_OFTEN.includes(code)) return { kind: "too_often", code };
  return { kind: "unavailable", code };
}

export type PhotoAnswer =
  /** The account was read and has a picture. `accountId` is Meta's own number for the account, `address` where its picture is, both from the same answer. */
  | { kind: "picture"; accountId: string; address: string }
  /** The account was read and shows no picture. */
  | { kind: "no_picture" }
  | Failure;

/**
 * Reads Meta's answer to "the number and the profile picture of the professional account called
 * <nameKey>" (plans/29). The number is kept as text, exactly as it came. The address is only
 * handed on here; whether it may be fetched is decided in photo-fetch.ts.
 */
export function readInstagramPhotoAnswer(body: string, nameKey: string): PhotoAnswer {
  const answer = parsed(body);
  if (!answer) return { kind: "unavailable" };
  const failure = metaFailure(answer);
  if (failure) return failure;
  const found = answer.business_discovery as { id?: unknown; username?: unknown; profile_picture_url?: unknown } | undefined;
  if (!found || typeof found !== "object" || typeof found.username !== "string") return { kind: "unavailable" };
  // The answer must be about the account we asked for.
  if (found.username.toLowerCase() !== nameKey.toLowerCase()) return { kind: "unavailable" };
  // The account's own number, from inside the same answer as the picture. (The number beside it, outside, is ours.)
  if (typeof found.id !== "string" || !/^[0-9]{5,30}$/.test(found.id)) return { kind: "unavailable" };
  if (found.profile_picture_url === undefined) return { kind: "no_picture" };
  if (typeof found.profile_picture_url !== "string" || found.profile_picture_url.length === 0 || found.profile_picture_url.length > 2000) return { kind: "unavailable" };
  return { kind: "picture", accountId: found.id, address: found.profile_picture_url };
}

export type BioSettings = {
  /** Meta's key, and the number of our own Instagram account (not a secret), which the request is asked as. */
  instagram: { token: string; accountId: string } | null;
};

/** Connect's own key for Instagram, with which a host's public profile picture is read. Null while it is not set. */
export function bioSettings(): BioSettings {
  const token = process.env.INSTAGRAM_CHECK_TOKEN?.trim();
  const accountId = process.env.INSTAGRAM_CHECK_ACCOUNT_ID?.trim();
  return {
    instagram: token && accountId && /^[0-9]{5,30}$/.test(accountId) ? { token, accountId } : null,
  };
}

/** How long a request may take, waiting for the answer and reading it. */
const TIME_LIMIT_MS = 8_000;
/** The longest answer that is read. A picture's address is a few thousand characters at most; a list of videos is far below this. */
const ANSWER_MAX_BYTES = 256 * 1024;

/**
 * One fresh request, with our key in a header. It never follows a redirect, so the key only ever
 * goes to the address written here. Null when it did not get through, took too long, was longer than any
 * real answer, or could not be read. It is read piece by piece and dropped the moment it is too long.
 */
async function ask(address: URL, keyHeader: Record<string, string>): Promise<string | null> {
  return (await askNetwork(address, keyHeader))?.body ?? null;
}

/**
 * The same one careful request, for the other questions Connect asks a network with its own key or with none
 * (plans/103-new-videos-as-posts.md): the answer's text together with the HTTP number it came with. Null as above.
 */
export async function askNetwork(address: URL, headers: Record<string, string>): Promise<{ status: number; body: string } | null> {
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const answer = await fetch(address, { headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIME_LIMIT_MS) });
    reader = answer.body?.getReader();
    if (!reader) return { status: answer.status, body: "" };
    const pieces: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > ANSWER_MAX_BYTES) return null;
      pieces.push(next.value);
    }
    // Read as a browser's own "text()" reads it: a mark at the very start that only says "this is UTF-8" is left out.
    return { status: answer.status, body: new TextDecoder().decode(Buffer.concat(pieces)) };
  } catch {
    return null;
  } finally {
    // Whatever was not read is let go of.
    void reader?.cancel().catch(() => undefined);
  }
}

export type PhotoReader = (nameKey: string) => Promise<PhotoAnswer>;

/**
 * Asks Meta for the number and the profile picture of one Instagram account, with the same key,
 * its key in a header and under the care described above (plans/29). `nameKey` is the cleaned-up name the app
 * stores (see social.ts); it is checked again here, so nothing else can ever be put into a request. One request, no second try.
 */
export const readInstagramPhoto: PhotoReader = async (nameKey) => {
  const settings = bioSettings();
  let answer: PhotoAnswer = { kind: "unavailable" };
  if (settings.instagram && /^[a-z0-9._]{1,30}$/.test(nameKey)) {
    const address = new URL(`https://graph.facebook.com/v27.0/${settings.instagram.accountId}`);
    address.searchParams.set("fields", `business_discovery.username(${nameKey}){id,username,profile_picture_url}`);
    const body = await ask(address, { authorization: `Bearer ${settings.instagram.token}` });
    if (body !== null) answer = readInstagramPhotoAnswer(body, nameKey);
  }
  if (answer.kind === "too_often" || answer.kind === "refused" || answer.kind === "unavailable") {
    console.error(`[host-photo] instagram: ${answer.kind}${answer.code === undefined ? "" : ` (${answer.code})`}`);
  }
  return answer;
};
