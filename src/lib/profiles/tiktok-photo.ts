/**
 * "Use my TikTok photo" (plans/33): starting the sign-in and finishing it. Connect keeps no key
 * from TikTok, so a host's profile picture can only be had when the host signs in there. The try
 * is written down at the press and carried through the sign-in inside the signed note; what
 * comes back continues that try and no other.
 *
 * A sign-in for the photo never changes the account on the host's page: nothing here calls the
 * function that confirms an account. The key TikTok gives is used for one question and handed
 * back, as for "Connect your TikTok".
 */
import { randomBytes } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { readAppPhotoNote, readPhotoNote, sameValue, writeAppPhotoNote, writePhotoNote } from "./login-note";
import { abandonTry, endTakenUpTry, finishTikTokTry, startPhotoTry, takeUpTry, tikTokTryOf, TRY_OTHER_ACCOUNT, TRY_TAKEN_ACCOUNT, type PhotoOptions, type PhotoOutcome } from "./photo";
import { photoNotice } from "./photo-words";
import { noteRefusedSignIn } from "./profiles";
import { hasBothScopes, TIKTOK_LOGIN_MINUTES, tiktokAccountFor, tiktokLoginUrl, type TikTokLookup, type TikTokSettings } from "./tiktok";
import { TIKTOK_OFF } from "./tiktok-login";

const NOT_FINISHED = "Your photo was not taken from TikTok. Nothing was changed. Please try again.";
/** The sentence, and what the try is ended with, when the person came back without finishing at TikTok, or without both permissions. */
const LEFT_TIKTOK = { said: "You did not finish at TikTok. Nothing was changed.", detail: "the host did not finish at TikTok" };
const NO_PERMISSION = {
  said: "TikTok did not share your account's name with us. Nothing was changed. Please try again and leave both switches on at TikTok.",
  detail: "a permission was not given at TikTok",
};

/**
 * The press. Starts the try (with every refusal a press can meet) and, if it started, says where
 * to send the host and which note to keep in their browser until they come back.
 */
export async function startTikTokPhoto(input: { userId: string; now: Date; settings: TikTokSettings }, options: Pick<PhotoOptions, "services" | "clock" | "diaryHosts"> = {}): Promise<{ url: string; note: string; maxAgeSeconds: number; tryId: string } | { refused: Exclude<PhotoOutcome, "shown"> }> {
  const started = await startPhotoTry({ userId: input.userId, network: "tiktok" }, options);
  if (typeof started === "string") return { refused: started };
  const state = randomBytes(24).toString("base64url");
  const expiresAt = new Date(input.now.getTime() + TIKTOK_LOGIN_MINUTES * 60_000);
  return {
    url: tiktokLoginUrl({ clientKey: input.settings.clientKey, returnUrl: input.settings.returnUrl, state }),
    note: writePhotoNote({ state, userId: input.userId, expiresAt, tryId: started.tryId }, input.settings.signingSecret),
    maxAgeSeconds: TIKTOK_LOGIN_MINUTES * 60,
    tryId: started.tryId,
  };
}

/** The press wrote its try, but the note could not be put in the host's browser: the try is ended, so the host is not told to "finish at TikTok" when they were never sent there. */
export async function giveUpTikTokPhoto(input: { userId: string; tryId: string; now: Date }): Promise<void> {
  await abandonTry({ userId: input.userId, tryId: input.tryId }, input.now);
}

/**
 * Whether the cookie holds the note of a sign-in for a photo, told by its shape alone: a photo's
 * note has one part more than an ordinary one. The return address asks this only to know which
 * of the two kinds of return answers. Whether the note is genuine and in date is checked by the
 * function that then handles it (finishTikTokPhoto here, finishTikTokLogin for the other kind).
 * So a host who took too long at TikTok is told about their photo, and not about connecting.
 */
export function isPhotoReturn(note: string | undefined): boolean {
  return typeof note === "string" && note.split(".").length === 5;
}

/**
 * The host is back from TikTok after "Use my TikTok photo". Returns the sentence to show them on
 * the Hosting page. The caller has already removed the cookie. In this order:
 *
 *   1. our own note, the value TikTok sent along, and the same person. If any does not fit,
 *      nothing is touched: a note can be genuine and still belong to another tab's sign-in.
 *   2. the try named in the note is taken up. If it cannot be (the same return a second time, or
 *      the try has ended), nothing more happens.
 *   3. only now, as the one return that owns the try: the host did not finish at TikTok, a
 *      permission is missing, or the person may not go on. Each ends the try there and then.
 *   4. TikTok is asked, with the picture, and the answer goes to finishTikTokTry.
 */
export async function finishTikTokPhoto(input: {
  settings: TikTokSettings | null;
  /** What TikTok put in the address: a one-time code, our value and the permissions given, or an error. */
  code: string | null;
  state: string | null;
  scopes: string | null;
  refused: boolean;
  /** The cookie's value. */
  note: string | undefined;
  /** The person logged in to Connect right now. */
  userId: string;
  now: Date;
  /** Only the check script passes these, to pretend TikTok's side, the picture server and the checking services. */
  accountFor?: TikTokLookup;
  photo?: PhotoOptions;
}): Promise<string> {
  if (!input.settings) return TIKTOK_OFF;
  const settings = input.settings;
  const started = readPhotoNote(input.note, settings.signingSecret, input.now);
  if (!started || !input.state || !sameValue(started.state, input.state) || started.userId !== input.userId) return NOT_FINISHED;

  return takenUp({ ...input, settings }, started.tryId);
}

/** Steps 2 to 4 of a photo's return, for the website's return and the phone app's alike: the person is known by now. */
async function takenUp(input: Parameters<typeof finishTikTokPhoto>[0] & { settings: TikTokSettings }, tryId: string): Promise<string> {
  // If taking the try up fails, nobody knows whether this return owns the try: nothing is ended, and the host is told
  // that something of ours went wrong.
  const took = await takeUpTry({ userId: input.userId, tryId }, input.now).catch(() => null);
  if (took === null) return photoNotice({ outcome: "failed" }, "tiktok");
  if (!took) return photoNotice({ outcome: "already_returned" }, "tiktok");

  // From here on this return owns the try. Whatever of our own breaks before the try has its result, the try is ended
  // if it still can be (so it is not left taken up and running), and the host is told plainly.
  try {
    return await ownedReturn(input, tryId);
  } catch (error) {
    console.error("[tiktok] a photo's return failed", error instanceof Error ? error.name : "error");
    await endTakenUpTry(tryId, "stopped", "the return failed", input.now).catch(() => undefined);
    return photoNotice({ outcome: "failed" }, "tiktok");
  }
}

/** Steps 3 and 4 of a photo's return, for the one return that has taken the try up. */
async function ownedReturn(input: Parameters<typeof finishTikTokPhoto>[0] & { settings: TikTokSettings }, tryId: string): Promise<string> {
  const settings = input.settings;
  if (input.refused || !input.code) {
    await endTakenUpTry(tryId, "stopped", LEFT_TIKTOK.detail, input.now);
    return LEFT_TIKTOK.said;
  }
  if (!hasBothScopes(input.scopes)) {
    await endTakenUpTry(tryId, "stopped", NO_PERMISSION.detail, input.now);
    return NO_PERMISSION.said;
  }
  const [person] = await db.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId));
  if (!person || person.pausedAt || person.closedAt) {
    await endTakenUpTry(tryId, "stopped", "the account could no longer do this", input.now);
    return photoNotice({ outcome: "cannot" }, "tiktok");
  }

  const withPicture: TikTokLookup = (code, tiktok) => tiktokAccountFor(code, tiktok, undefined, { withPicture: true });
  const found = await (input.accountFor ?? withPicture)(input.code, settings).catch(() => ({ kind: "failed", reason: "no answer" }) as const);
  if (found.kind === "refused") {
    // TikTok did not accept our own keys or the permissions we ask for: the founder's page says so.
    console.error(`[tiktok] a photo's sign-in was not finished: our keys or permissions were refused (${found.reason})`);
    await noteRefusedSignIn(input.userId, "tiktok", input.now).catch(() => undefined);
    await endTakenUpTry(tryId, "not_fetched", "tiktok refused our keys or permissions", input.now);
    return photoNotice({ outcome: "not_fetched" }, "tiktok");
  }
  if (found.kind === "failed") {
    console.error(`[tiktok] a photo's sign-in was not finished: ${found.reason}`);
    await endTakenUpTry(tryId, "not_fetched", `tiktok: ${found.reason}`, input.now);
    return photoNotice({ outcome: "not_fetched" }, "tiktok");
  }
  return photoNotice(await finishTikTokTry({ userId: input.userId, tryId, account: found }, input.photo), "tiktok");
}

// ----------------------------------------------------------------------------
// From the phone app (plans/129-customers-connect-accounts.md, part 2)
// ----------------------------------------------------------------------------
//
// The app opens TikTok in the phone's browser sheet, which keeps no cookie of ours and may know nobody, or somebody
// else. So the signed note travels as the value TikTok hands back, and names only the try. That is safe for the
// photo, and only for the photo, because this sign-in attaches nothing: it fetches the picture of an account that is
// already connected to the person who pressed the button, and only if TikTok says the sign-in was that very account,
// by TikTok's own number. A link passed on to someone else gives nothing unless they sign in as that account.

/**
 * The press in the app. Only for an account connected by signing in (it has TikTok's number): an entry from the
 * days of a code is compared by name on the website, which is not enough when the browser that returns is unknown.
 */
export async function startTikTokPhotoForApp(input: { userId: string; now: Date; settings: TikTokSettings }, options: Pick<PhotoOptions, "services" | "clock" | "diaryHosts"> = {}): Promise<{ url: string; tryId: string } | { refused: Exclude<PhotoOutcome, "shown"> }> {
  const [entry] = await db
    .select({ providerAccountId: schema.socialAccounts.providerAccountId })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, input.userId), eq(schema.socialAccounts.network, "tiktok"), isNotNull(schema.socialAccounts.confirmedAt)));
  if (entry && !entry.providerAccountId) return { refused: "no_account" };
  const started = await startPhotoTry({ userId: input.userId, network: "tiktok" }, options);
  if (typeof started === "string") return { refused: started };
  const expiresAt = new Date(input.now.getTime() + TIKTOK_LOGIN_MINUTES * 60_000);
  const state = writeAppPhotoNote({ tryId: started.tryId, expiresAt }, input.settings.signingSecret);
  return { url: tiktokLoginUrl({ clientKey: input.settings.clientKey, returnUrl: input.settings.returnUrl, state }), tryId: started.tryId };
}

/**
 * Someone's browser is back from TikTok with the app's note. Nothing is said to that browser, whoever it is: the
 * result is the app's to ask for, signed in (`tikTokTrySaid`). Who the try belongs to is read from the try.
 */
export async function finishTikTokPhotoFromApp(input: Omit<Parameters<typeof finishTikTokPhoto>[0], "note" | "userId">): Promise<void> {
  if (!input.settings) return;
  const note = readAppPhotoNote(input.state, input.settings.signingSecret, input.now);
  const attempt = note ? await tikTokTryOf(note.tryId) : null;
  if (!note || !attempt) return;
  await takenUp({ ...input, settings: input.settings, note: undefined, userId: attempt.userId }, note.tryId);
}

/**
 * What the app says after the person is back from TikTok: the sentence of their own try, or nothing when the photo
 * was taken. A try nobody came back for is ended here: the person closed TikTok's page. `again`: the picture is
 * still being fetched or checked, so the app asks once more in a moment.
 */
export async function tikTokTryState(input: { userId: string; tryId: string; now: Date }): Promise<{ said: string; again: boolean }> {
  const attempt = await tikTokTryOf(input.tryId);
  const mine = attempt && attempt.userId === input.userId;
  const said = await tikTokTrySaid(input);
  // (Read before the sentence: a try that was open then and is ended by the question itself is not "still under way".)
  return { said, again: Boolean(mine) && said === photoNotice({ outcome: "running" }, "tiktok") };
}

/** The sentence alone (see `tikTokTryState`). */
export async function tikTokTrySaid(input: { userId: string; tryId: string; now: Date }): Promise<string> {
  let attempt = await tikTokTryOf(input.tryId);
  if (!attempt || attempt.userId !== input.userId) return "";
  if (attempt.result === null && !attempt.returned) {
    await abandonTry({ userId: input.userId, tryId: input.tryId }, input.now, LEFT_TIKTOK.detail);
    attempt = await tikTokTryOf(input.tryId);
    if (!attempt) return "";
  }
  // Taken up by a return that is still fetching or checking the picture.
  if (attempt.result === null) return photoNotice({ outcome: "running" }, "tiktok");
  if (attempt.result === "shown") return "";
  if (attempt.detail === LEFT_TIKTOK.detail) return LEFT_TIKTOK.said;
  if (attempt.detail === NO_PERMISSION.detail) return NO_PERMISSION.said;
  if (attempt.detail === TRY_OTHER_ACCOUNT) return photoNotice({ outcome: "other_account" }, "tiktok");
  if (attempt.detail === TRY_TAKEN_ACCOUNT) return photoNotice({ outcome: "taken_account" }, "tiktok");
  const known: PhotoOutcome[] = ["not_accepted", "refused_before", "no_picture", "not_fetched", "not_checked", "stopped"];
  const outcome = known.find((one) => one === attempt.result);
  // ("unusable" carries the reason, which is the try's own detail.)
  if (attempt.result === "unusable") return photoNotice({ outcome: "unusable", detail: attempt.detail ?? undefined }, "tiktok");
  return photoNotice({ outcome: outcome ?? "failed" }, "tiktok");
}
