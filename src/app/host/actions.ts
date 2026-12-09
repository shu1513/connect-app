"use server";

import { and, eq } from "drizzle-orm";
import { readShown } from "@/legal/accept";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { setVerifiedOnly } from "@/lib/booking/bookings";
import { withNotice } from "@/lib/notice";
import { collectEarnings } from "@/lib/payments/collect";
import { EARNINGS_WORDS } from "@/lib/payments/earnings-words";
import { ensurePayoutAccount, payoutSetupLink, PayoutSetupError, publicAppUrl } from "@/lib/payments/hosts";
import { MoneyError } from "@/lib/payments/operations";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";
import { isAutomatic } from "@/lib/profiles/bio-check";
import { priceCents, saveCancelRuleFor } from "@/lib/profiles/hosting-steps";
import { ACCOUNT_WORDS, accountAdded, accountReadyWords, countryChanged, HOSTING_WORDS, MOVE_WORDS } from "@/lib/profiles/hosting-words";
import { cancelMove, changeCountryFor, earlierAccountsOf, moveLink } from "@/lib/profiles/move";
import {
  addSocialName,
  answerHostBox,
  createHostProfile,
  ProfileError,
  removeSocialName,
  chooseHeading,
  setProfileHidden,
  socialNameReady,
  switchVideos,
  updateHostProfile,
} from "@/lib/profiles/profiles";
import { isPostNetwork } from "@/lib/posts/rules";
import { NETWORK_NAMES, toldAtConfirm } from "@/lib/posts/views";
import { slideWords } from "@/lib/posts/words";
import { removePhoto, takePhoto } from "@/lib/profiles/photo";
import { photoNotice } from "@/lib/profiles/photo-words";
import { giveUpTikTokPhoto, startTikTokPhoto } from "@/lib/profiles/tiktok-photo";
import { INSTAGRAM_COOKIE, INSTAGRAM_COOKIE_PATH, instagramSettings } from "@/lib/profiles/instagram";
import { INSTAGRAM_OFF, startInstagramLogin } from "@/lib/profiles/instagram-login";
import { TIKTOK_COOKIE, TIKTOK_COOKIE_PATH, tiktokSettings } from "@/lib/profiles/tiktok";
import { startTikTokLogin, TIKTOK_OFF } from "@/lib/profiles/tiktok-login";
import { YOUTUBE_COOKIE, YOUTUBE_COOKIE_PATH, youtubeSettings } from "@/lib/profiles/youtube";
import { startYouTubeLogin, YOUTUBE_OFF } from "@/lib/profiles/youtube-login";
import { requireActiveUser, requireUser } from "@/lib/session";
import { MissedCallsError, takeCallsAgain } from "@/lib/missed-calls/missed-calls";
import { MISSED_CALLS_WORDS } from "@/lib/missed-calls/words";

function back(text: string): never {
  redirect(withNotice("/host", text));
}

function problem(error: unknown): string {
  if (error instanceof ProfileError) return error.message;
  console.error("[profiles] action failed", error);
  return HOSTING_WORDS.wentWrong;
}

/** Sends the host to Stripe's own form to set up (or finish setting up) their payout account. */
export async function startPayoutSetup() {
  const user = await requireActiveUser();
  let url: string;
  try {
    const accountId = await ensurePayoutAccount(user);
    const base = publicAppUrl();
    url = await payoutSetupLink(accountId, {
      returnUrl: `${base}/host/payouts-return`,
      refreshUrl: `${base}/host/payouts-return?again=1`,
    });
  } catch (error) {
    // A reason the host can read (no profile yet, or an account in another country than their profile's).
    if (error instanceof PayoutSetupError) back(error.message);
    console.error("[payments] could not start payout setup", error);
    back(PAYOUT_WORDS.notStartedNow);
  }
  redirect(url);
}

/**
 * The host presses "Collect earnings". The host is the logged-in person and the money goes to their
 * own payout account; nothing about either is taken from the page. A paused host may collect:
 * pausing stops new requests and calls, it does not keep back money already earned.
 */
export async function collectEarningsAction(formData: FormData) {
  const user = await requireUser("/host");
  let notice: string;
  try {
    await collectEarnings({ collectionId: String(formData.get("collectionId") ?? ""), hostId: user.id, startedBy: user.id });
    notice = EARNINGS_WORDS.accepted;
  } catch (error) {
    // A MoneyError is a refusal before anything was accepted. Anything else may have happened after
    // acceptance (even a lost answer from the database), so it must not claim that nothing was sent.
    if (error instanceof MoneyError) notice = `${error.message}${EARNINGS_WORDS.nothingSent}`;
    else {
      console.error("[payments] collecting earnings failed", error);
      notice = EARNINGS_WORDS.notConfirmed;
    }
  }
  redirect(`${withNotice("/host", notice)}#paid`);
}

/** The host chooses how long before the start cancelling is free. Applies to calls created from now on. */
export async function saveCancelRule(formData: FormData) {
  const user = await requireActiveUser();
  if (!(await saveCancelRuleFor(user.id, Number(formData.get("freeCancelMinutes"))))) back(HOSTING_WORDS.cancelRuleChoose);
  back(HOSTING_WORDS.cancelRuleSaved);
}

/** The host chooses whether only people who have confirmed their ID can ask for a call. Applies to new requests. */
export async function saveVerifiedOnly(formData: FormData) {
  const user = await requireActiveUser();
  const on = formData.get("verifiedOnly") === "on";
  await setVerifiedOnly(user.id, on);
  back(on ? HOSTING_WORDS.verifiedOn : HOSTING_WORDS.verifiedOff);
}

/** Every language box that was ticked, as the form sent it. What is allowed is decided where the profile is written. */
function tickedLanguages(formData: FormData): string[] {
  return formData.getAll("languages").map(String);
}

/** A person applies to host. The profile is not public until the founder approves it. */
export async function createProfile(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    await createHostProfile(user.id, {
      handle: String(formData.get("handle") ?? ""),
      displayName: String(formData.get("displayName") ?? ""),
      about: String(formData.get("about") ?? ""),
      pricePer15Cents: priceCents(formData.get("price")),
      country: String(formData.get("country") ?? ""),
      languages: tickedLanguages(formData),
      sellerKind: String(formData.get("sellerKind") ?? ""),
      // The Host Agreement as the form showed it; nothing when its box was not ticked.
      agreements: formData.get("hostAgreement") === "on" ? readShown(formData.get("shown")) : null,
    });
    notice = HOSTING_WORDS.applied;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * A host changes the country on her profile herself, while nobody has asked her for a call or paid her
 * (plans/83-a-host-changes-her-country.md, part 1).
 */
export async function changeCountry(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  let stripePage: string | null = null;
  try {
    // At once for a host nobody has asked or paid yet; a move for every other host (profiles/move.ts).
    const changed = await changeCountryFor(user.id, String(formData.get("newCountry") ?? ""));
    if (changed.is === "changed") notice = countryChanged(changed.country, changed.hadAccount);
    else {
      // The move is under way from here on. If Stripe's form cannot be opened now, the page offers it again.
      notice = MOVE_WORDS.started;
      stripePage = await moveLink(user, moveReturn()).catch((error) => {
        console.error("[profiles] Stripe's form for a move could not be opened", error instanceof Error ? error.name : "error");
        return null;
      });
    }
  } catch (error) {
    notice = problem(error);
  }
  if (stripePage) redirect(stripePage);
  back(notice);
}

/** Where Stripe sends a host back after the form for the new account of her move. */
function moveReturn() {
  const base = publicAppUrl();
  return { returnUrl: `${base}/host/move-return`, refreshUrl: `${base}/host/move-return?again=1` };
}

/** "Continue at Stripe": Stripe's form for the new payout account of the move that is under way. */
export async function continueMove() {
  const user = await requireActiveUser();
  let stripePage: string;
  try {
    stripePage = await moveLink(user, moveReturn());
  } catch (error) {
    if (error instanceof ProfileError || error instanceof PayoutSetupError) back(error.message);
    console.error("[profiles] Stripe's form for a move could not be opened", error instanceof Error ? error.name : "error");
    back(MOVE_WORDS.notStarted);
  }
  redirect(stripePage);
}

/** "Cancel the move". Also for a paused account: it only undoes. */
export async function cancelMoveAction() {
  const user = await requireUser("/host");
  let notice: string;
  try {
    notice = (await cancelMove(user.id)) ? MOVE_WORDS.cancelled : MOVE_WORDS.noMove;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * Stripe's form for a payout account a host had before she moved, so that she can put its bank details right
 * (a payment to that bank can still come back). Only one of her own earlier accounts, found by the row's ID.
 */
export async function openEarlierAccount(formData: FormData) {
  const user = await requireActiveUser();
  const id = String(formData.get("earlier") ?? "");
  const earlier = (await earlierAccountsOf(user.id)).find((one) => one.id === id);
  if (!earlier) back(MOVE_WORDS.notStarted);
  const base = publicAppUrl();
  const stripePage = await payoutSetupLink(earlier.accountId, { returnUrl: `${base}/host`, refreshUrl: `${base}/host` }).catch((error) => {
    console.error("[profiles] Stripe's form for an earlier payout account could not be opened", error instanceof Error ? error.name : "error");
    return null;
  });
  if (!stripePage) back(MOVE_WORDS.notStarted);
  redirect(stripePage);
}

export async function saveProfile(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    await updateHostProfile(user.id, {
      displayName: String(formData.get("displayName") ?? ""),
      about: String(formData.get("about") ?? ""),
      pricePer15Cents: priceCents(formData.get("price")),
      languages: tickedLanguages(formData),
      // Business or private, when the form asked it (it always does; a form from before this existed does not).
      sellerKind: formData.has("sellerKind") ? String(formData.get("sellerKind")) : undefined,
    });
    notice = HOSTING_WORDS.saved;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * The box at the top of the Hosting page: a host accepts the Host Agreement and says business or private (plans/46, decision 8).
 * Also for a paused account, the one step on this page that is: see `answerHostBox`.
 */
export async function answerHostBoxAction(formData: FormData) {
  const user = await requireUser();
  let notice: string;
  try {
    await answerHostBox(user.id, { sellerKind: String(formData.get("sellerKind") ?? ""), agreements: formData.get("hostAgreement") === "on" ? readShown(formData.get("shown")) : null });
    notice = HOSTING_WORDS.boxSaved;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * "Take calls again": a host who was paused for two missed calls in a row lifts that pause herself
 * (plans/99-host-misses-calls.md). From the box on her home page or her Hosting page; she is back where she pressed.
 */
export async function takeCallsAgainAction(formData: FormData) {
  const user = await requireActiveUser();
  const to = formData.get("from") === "home" ? "/" : "/host";
  let notice: string;
  try {
    const { membersTold } = await takeCallsAgain({ hostId: user.id, by: "host", now: new Date() });
    notice = MISSED_CALLS_WORDS.takingAgain(membersTold > 0);
  } catch (error) {
    if (!(error instanceof MissedCallsError)) throw error;
    notice = error.message;
  }
  redirect(withNotice(to, notice));
}

export async function setHidden(formData: FormData) {
  const user = await requireActiveUser();
  const hidden = formData.get("hidden") === "yes";
  await setProfileHidden(user.id, hidden);
  back(hidden ? HOSTING_WORDS.nowHidden : HOSTING_WORDS.nowShown);
}

export async function addSocial(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    const network = String(formData.get("network") ?? "");
    await addSocialName(user.id, network, String(formData.get("name") ?? ""));
    notice = accountAdded(network, isAutomatic(network));
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * The host says the code is in place ("Check now" or "I've done it"). Whether Connect looks itself
 * or the founder is asked is decided on the server from the entry, never from the button pressed.
 */
export async function socialReady(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    const { outcome, network, nameKey } = await socialNameReady(user.id, String(formData.get("id") ?? ""));
    // Her new videos are shown from this moment, and she is told so here (plans/103-new-videos-as-posts.md, the founder's decision).
    notice = accountReadyWords(outcome, network, nameKey) + (await toldAtConfirm(user.id, outcome, network, "website"));
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** The slide "Show my new videos on Connect" under a confirmed account (plans/103-new-videos-as-posts.md). */
export async function setVideos(formData: FormData) {
  const user = await requireActiveUser();
  const network = String(formData.get("network") ?? "");
  let notice: string;
  try {
    const { outcome, code } = await switchVideos(user.id, network, formData.get("on") === "1");
    const [account] = await db
      .select({ nameKey: schema.socialAccounts.nameKey })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.userId, user.id), eq(schema.socialAccounts.network, network)));
    notice = slideWords(outcome, isPostNetwork(network) ? NETWORK_NAMES[network] : network, account?.nameKey ?? "", code);
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

export async function removeSocial(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    await removeSocialName(user.id, String(formData.get("id") ?? ""));
    notice = ACCOUNT_WORDS.removed;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** "Use as my heading": which account counts, and that it is hers, is decided in chooseHeading. */
export async function pickHeading(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    await chooseHeading(user.id, String(formData.get("id") ?? ""));
    notice = ACCOUNT_WORDS.headingChanged;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * "Use my Instagram photo" and "Update" (plans/29). The host is the logged-in person, never taken
 * from the form; the network's name is checked here. Everything else is decided in takePhoto.
 */
export async function usePhoto(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  try {
    if (formData.get("network") !== "instagram") throw new ProfileError("Choose one of your confirmed accounts.");
    notice = photoNotice(await takePhoto({ userId: user.id, network: "instagram" }), "instagram");
  } catch (error) {
    notice = problem(error);
  }
  redirect(`${withNotice("/host", notice)}#photo`);
}

/** The host removes their photo. Their page shows the letter again. */
export async function removeOwnPhoto() {
  const user = await requireActiveUser();
  let notice: string;
  try {
    notice = (await removePhoto({ userId: user.id, now: new Date() })) ? "Your photo was removed." : "You have no photo to remove.";
  } catch (error) {
    notice = problem(error);
  }
  redirect(`${withNotice("/host", notice)}#photo`);
}

/**
 * "Connect your Instagram": sends the host to Meta to log in there and share their Instagram
 * account. A note of who started is kept in a cookie only this server can read and that is sent
 * only to the return address.
 */
export async function connectInstagram() {
  const user = await requireActiveUser();
  const settings = instagramSettings();
  if (!settings) back(INSTAGRAM_OFF);
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  if (!profile) back("Fill in your host profile first.");
  const login = startInstagramLogin({ userId: user.id, now: new Date(), settings });
  (await cookies()).set(INSTAGRAM_COOKIE, login.note, {
    httpOnly: true,
    secure: true,
    // "lax" is what lets the cookie come back when Meta returns the host to us.
    sameSite: "lax",
    path: INSTAGRAM_COOKIE_PATH,
    maxAge: login.maxAgeSeconds,
  });
  redirect(login.url);
}

/**
 * "Use my TikTok photo" and "Update" for a photo that came from TikTok (plans/33). Connect keeps no
 * key from TikTok, so this sends the host to TikTok's sign-in; the picture comes back with it. The
 * try is written down first, and every refusal a press can meet is told here, before the host is
 * sent anywhere. The host is the logged-in person, never taken from the form.
 */
export async function useTikTokPhoto() {
  const user = await requireActiveUser();
  const settings = tiktokSettings();
  if (!settings) redirect(`${withNotice("/host", TIKTOK_OFF)}#photo`);
  let login: Awaited<ReturnType<typeof startTikTokPhoto>>;
  try {
    login = await startTikTokPhoto({ userId: user.id, now: new Date(), settings });
  } catch (error) {
    redirect(`${withNotice("/host", problem(error))}#photo`);
  }
  if ("refused" in login) redirect(`${withNotice("/host", photoNotice({ outcome: login.refused }, "tiktok"))}#photo`);
  let noteKept = true;
  try {
    (await cookies()).set(TIKTOK_COOKIE, login.note, {
      httpOnly: true,
      secure: true,
      // "lax" is what lets the cookie come back when TikTok returns the host to us.
      sameSite: "lax",
      path: TIKTOK_COOKIE_PATH,
      maxAge: login.maxAgeSeconds,
    });
  } catch (error) {
    // The try is written, but the host cannot be sent to TikTok with its note: the try is ended again, so that a
    // second press is not told to "finish at TikTok".
    console.error("[profiles] the note of a photo's sign-in could not be kept", error instanceof Error ? error.name : "error");
    noteKept = false;
    await giveUpTikTokPhoto({ userId: user.id, tryId: login.tryId, now: new Date() }).catch(() => undefined);
  }
  if (!noteKept) redirect(`${withNotice("/host", photoNotice({ outcome: "failed" }, "tiktok"))}#photo`);
  redirect(login.url);
}

/**
 * "Connect your YouTube" (plans/104-connect-your-youtube.md): sends the host to Google to sign in there and
 * allow Connect to see her YouTube account. A note of who started is kept in a cookie only this server can
 * read and that is sent only to the return address.
 */
export async function connectYouTube() {
  const user = await requireActiveUser();
  const settings = youtubeSettings();
  if (!settings) back(YOUTUBE_OFF);
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  if (!profile) back("Fill in your host profile first.");
  const login = startYouTubeLogin({ userId: user.id, now: new Date(), settings });
  (await cookies()).set(YOUTUBE_COOKIE, login.note, {
    httpOnly: true,
    secure: true,
    // "lax" is what lets the cookie come back when Google returns the host to us.
    sameSite: "lax",
    path: YOUTUBE_COOKIE_PATH,
    maxAge: login.maxAgeSeconds,
  });
  redirect(login.url);
}

/**
 * "Connect your TikTok": sends the host to TikTok to log in there. A note of who started is kept
 * in a cookie only this server can read and that is sent only to the return address.
 */
export async function connectTikTok() {
  const user = await requireActiveUser();
  const settings = tiktokSettings();
  if (!settings) back(TIKTOK_OFF);
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  if (!profile) back("Fill in your host profile first.");
  const login = startTikTokLogin({ userId: user.id, now: new Date(), settings });
  (await cookies()).set(TIKTOK_COOKIE, login.note, {
    httpOnly: true,
    secure: true,
    // "lax" is what lets the cookie come back when TikTok returns the host to us.
    sameSite: "lax",
    path: TIKTOK_COOKIE_PATH,
    maxAge: login.maxAgeSeconds,
  });
  redirect(login.url);
}
