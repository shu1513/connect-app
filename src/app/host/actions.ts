"use server";

import { pressMarkOf } from "@/lib/payments/press-mark";
import { signInOnFor } from "@/lib/profiles/sign-ins";
import { and, eq } from "drizzle-orm";
import { acceptIdentityNotice, AgreementError, readShown } from "@/legal/accept";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { setVerifiedOnly } from "@/lib/booking/bookings";
import { withNotice } from "@/lib/notice";
import { idChoicePage } from "@/lib/safety/id-choice-page";
import { hostPartAddress, type HostPart } from "@/lib/profiles/host-part";
import { collectEarnings } from "@/lib/payments/collect";
import { earningsSaidIn } from "@/lib/payments/earnings-said";
import { payoutSetupLink, PayoutSetupError, publicAppUrl, websitePayoutForm } from "@/lib/payments/hosts";
import { acceptNeedsOf } from "@/lib/profiles/accept-needs";
import { IdentityError, IdentityHeld, startNumberedCheck } from "@/lib/safety/identity";
import { MoneyError } from "@/lib/payments/operations";
import { priceCents, saveCancelRuleFor } from "@/lib/profiles/hosting-steps";
import { hostProfileSaid } from "@/lib/profiles/host-profile-said";
import { countryRefusalSaid, countrySaid } from "@/lib/profiles/country-said";
import { cancelMove, changeCountryFor, earlierAccountsOf, moveLink } from "@/lib/profiles/move";
import {
  answerHostBox,
  isHost,
  ProfileError,
  removeSocialName,
  chooseHeading,
  isPageVisibility,
  setPageVisibility,
  switchVideos,
  updateHostProfile,
} from "@/lib/profiles/profiles";
import { isPostNetwork } from "@/lib/posts/rules";
import { NETWORK_NAMES } from "@/lib/posts/views";
import { removePhoto, takePhoto } from "@/lib/profiles/photo";
import { photoAddress, photoPageOf } from "@/lib/profiles/photo-address";
import { photoNotice } from "@/lib/profiles/photo-words";
import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";
import { youtubePhotoOn } from "@/lib/profiles/youtube-photo";
import { giveUpTikTokPhoto, startTikTokPhoto } from "@/lib/profiles/tiktok-photo";
import { INSTAGRAM_COOKIE, INSTAGRAM_COOKIE_PATH, instagramSettings } from "@/lib/profiles/instagram";
import { startInstagramLogin } from "@/lib/profiles/instagram-login";
import { noteStartBack, notOwnStartForm } from "@/lib/profiles/start-back";
import { TIKTOK_BACK_COOKIE, TIKTOK_COOKIE, TIKTOK_COOKIE_PATH, tiktokSettings } from "@/lib/profiles/tiktok";
import { startTikTokLogin } from "@/lib/profiles/tiktok-login";
import { YOUTUBE_COOKIE, YOUTUBE_COOKIE_PATH, youtubeSettings } from "@/lib/profiles/youtube";
import { startYouTubeLogin } from "@/lib/profiles/youtube-login";
import { requireActiveUser, requireUser } from "@/lib/session";
import { ownPageAfterIntro, removeIntroVideo, saveIntroVideo } from "@/lib/intro/intro";
import { accountsSaid } from "@/lib/profiles/accounts-said";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { say } from "@/lib/home/say";
import { MissedCallsError, takeCallsAgain } from "@/lib/missed-calls/missed-calls";
import { takingAgainSaid } from "@/lib/missed-calls/pause-words";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/** Back to the Hosting page with what the step has to say: in the part the button stands in, which is then drawn open (plans/183), or at the top of the page. */
function back(text: string, part?: HostPart): never {
  redirect(part ? hostPartAddress(part, text) : withNotice("/host", text));
}

/**
 * A step that connects an account could not start. A host is told on her Hosting page, where she connects. Anyone
 * else connects in the photo part of the Account page, and is told there (plans/129-customers-connect-accounts.md).
 */
async function notConnected(userId: string, text: string): Promise<never> {
  redirect((await isHost(userId)) ? hostPartAddress("social", text) : photoAddress("/account", text));
}

/**
 * What a step that failed says, in the reader's language (plans/171, pieces 3c to 3f): applying, the box at the
 * top of the page, her profile's form, her accounts, her intro video, her videos' slide and her photo. A refusal
 * says its own sentence; "Something went wrong. …" is the Following page's word.
 */
function problemSaid(error: unknown, language: Language): string {
  if (error instanceof ProfileError) return refusalSaid(error, language);
  console.error("[profiles] action failed", error);
  return words(language, "following").wentWrong;
}

/** "Connecting with Instagram is not switched on yet.", for a press on a button whose sign-in is not set up. */
async function notSwitchedOn(network: keyof typeof NETWORKS): Promise<string> {
  const mine = await accountsSaid();
  return say(mine.accounts.off, { network: NETWORKS[network].label }, mine.language);
}

/**
 * The same for the steps on her country and her payout account (plans/171, piece 3h). A refusal that names a
 * country says it in the language of its sentence (src/lib/profiles/country-lines.ts).
 */
function countryProblemSaid(error: unknown, language: Language): string {
  if (error instanceof ProfileError || error instanceof PayoutSetupError) return countryRefusalSaid(error, language);
  return problemSaid(error, language);
}

/** Sends the host to Stripe's own form to set up (or finish setting up) their payout account. */
export async function startPayoutSetup() {
  return startPayoutSetupFrom("/host");
}

/** Stripe's payout form, opened from the page `from`: a press that is refused comes back there, with the reason. */
async function startPayoutSetupFrom(from: string) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let url: string;
  try {
    url = await websitePayoutForm(user);
  } catch (error) {
    // A reason the host can read (no profile yet, or an account in another country than their profile's).
    // (On the Hosting page the reason is said in "Getting paid", where the button was pressed.)
    const refused = (text: string) => (from === "/host" ? hostPartAddress("paid", text) : withNotice(from, text));
    if (error instanceof PayoutSetupError) redirect(refused(refusalSaid(error, language)));
    console.error("[payments] could not start payout setup", error);
    redirect(refused(words(language, "payouts").notStartedNow));
  }
  redirect(url);
}

/** A form of `/start` that was drawn for another account (see `notOwnStartForm`): back to `/start`, drawn for the one signed in now. */
async function staleStartForm(): Promise<never> {
  redirect(withNotice("/start", words(await viewerLanguage(), "following").wentWrong));
}

/**
 * The one button for what a host still needs before she can accept a call (plans/176-two-steps-to-start.md,
 * part 3): "Confirm my ID and set up payouts", or the one of the two that is left. What is open is read here, at
 * the press, never taken from the page.
 *
 * With the ID check open, Stripe's check opens at once. Pressing the button is her agreement to the Identity Check
 * Notice linked under it (part 4): that is written down first, in the version the page carried, and only then is
 * Stripe asked for a check. When her payouts are open too, the address Stripe sends her back to says "payouts next"
 * and carries the check's own number, and the page there leads her on to Stripe's payout form
 * (src/app/identity/return/page.tsx). With only her payouts open, Stripe's payout form opens.
 *
 * `from`: the page the button stood on ("requests", "start" for the small screens of `/start`, or her Hosting
 * page), where a refused press is said.
 */
export async function startAcceptSetup(formData: FormData) {
  const user = await requireActiveUser();
  const from = formData.get("from") === "requests" ? "/host/requests" : formData.get("from") === "start" ? "/start" : "/host";
  if (notOwnStartForm(formData, user.id)) return staleStartForm();
  // The same for the button on her Home page, her Hosting page and her requests, which name whose they are: a page
  // left open while someone else signed in in this browser starts no ID check and writes no agreement for that
  // other account. It leads to the page, drawn for the one signed in now.
  const owner = formData.get("owner");
  if (typeof owner === "string" && owner !== user.id) redirect(from);
  const needs = await acceptNeedsOf(user.id);
  // Nothing is open any more (a page left open), or only a check that is under way: the page says how things stand.
  if (needs.button === null) redirect(from);
  if (needs.button === "payouts") return startPayoutSetupFrom(from);
  const language = await viewerLanguage();
  let url: string;
  try {
    const noticeVersion = await acceptIdentityNotice({ userId: user.id, shown: readShown(formData.get("shown")), now: new Date() });
    const carry = `next=${encodeURIComponent(from)}`;
    const then = needs.button === "both";
    ({ url } = await startNumberedCheck(user, (checkId) => `${publicAppUrl()}/identity/return?${carry}${then ? `&then=payouts&check=${checkId}` : ""}`, noticeVersion));
  } catch (error) {
    // Nothing to say (plans/200, rule 2): Stripe is looking at a check of hers, or will not check her because of her
    // age, and the page she pressed on says how things stand; or the account was paused by what the look at Stripe found.
    if (error instanceof IdentityHeld) redirect(error.why === "paused" ? "/paused" : from);
    const known = error instanceof IdentityError || error instanceof AgreementError;
    if (!known) console.error("[identity] could not start", error);
    redirect(withNotice(from, known ? refusalSaid(error, language) : words(language, "id-check").notStarted));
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
  // Said in the reader's language (plans/171, piece 3i): what the press answers, and the refusal's own sentence.
  const language = await viewerLanguage();
  const said = earningsSaidIn(language);
  // The form was drawn for someone else, who was signed in in this browser before (press-mark.ts): nothing is
  // collected, and she is shown her own earnings.
  if (formData.get("for") !== pressMarkOf(user.id)) redirect(hostPartAddress("paid", ""));
  let notice: string;
  // A press on her Home page (plans/186): once accepted, that page says what the collection did. A press that was
  // refused, or whose outcome is not known, leads to the earnings box as always: the whole explanation is there.
  let home: string | null = null;
  try {
    const seen = formData.get("seen");
    const collectionId = String(formData.get("collectionId") ?? "");
    await collectEarnings({ collectionId, hostId: user.id, startedBy: user.id, seen: typeof seen === "string" && seen !== "" ? seen : null });
    notice = said.terms.accepted;
    if (formData.get("from") === "home") home = `/?collected=${encodeURIComponent(collectionId)}`;
  } catch (error) {
    // A MoneyError is a refusal before anything was accepted. Anything else may have happened after
    // acceptance (even a lost answer from the database), so it must not claim that nothing was sent.
    if (error instanceof MoneyError) notice = said.refused(refusalSaid(error, language));
    else {
      console.error("[payments] collecting earnings failed", error);
      notice = said.terms.notConfirmed;
    }
  }
  redirect(home ?? hostPartAddress("paid", notice));
}

/** The host chooses how long before the start cancelling is free. Applies to calls created from now on. */
export async function saveCancelRule(formData: FormData) {
  const user = await requireActiveUser();
  // Said in the reader's language (plans/171, piece 3d), as the three steps below.
  const mine = await hostProfileSaid();
  if (!(await saveCancelRuleFor(user.id, Number(formData.get("freeCancelMinutes"))))) back(words(mine.language, "host-profile-refusals").cancelRuleChoose, "cancelling");
  back(mine.said.cancelRuleSaved, "cancelling");
}

/** The host chooses whether only people who have confirmed their ID can ask for a call. Applies to new requests. */
export async function saveVerifiedOnly(formData: FormData) {
  const user = await requireActiveUser();
  const on = formData.get("verifiedOnly") === "on";
  await setVerifiedOnly(user.id, on);
  const mine = await hostProfileSaid();
  const said = on ? mine.said.verifiedOn : mine.said.verifiedOff;
  // Saved from the box on the page after a call, or on the page of a report (plans/203, part B): she stays there.
  const from = idChoicePage(formData.get("back"));
  if (from) redirect(withNotice(from, said));
  back(said, "who-can-ask");
}

/** Every language box that was ticked, as the form sent it. What is allowed is decided where the profile is written. */
function tickedLanguages(formData: FormData): string[] {
  return formData.getAll("languages").map(String);
}

/**
 * A host changes the country on her profile herself, while nobody has asked her for a call or paid her
 * (plans/83-a-host-changes-her-country.md, part 1). The form's one more field, her price in US dollars, is there
 * only for a country that cannot be paid in the money of her price (plans/182, part 11).
 */
export async function changeCountry(formData: FormData) {
  const user = await requireActiveUser();
  const mine = await countrySaid();
  // The country she picked, by its two letters: a step that goes through has found it on the list.
  const to = String(formData.get("newCountry") ?? "");
  // Her price in US dollars, where the form drew the field; the shared step decides whether it is needed.
  const price = formData.get("price");
  let notice: string;
  let stripePage: string | null = null;
  try {
    // At once for a host nobody has asked or paid yet; a move for every other host (profiles/move.ts).
    const changed = await changeCountryFor(user.id, to, price === null ? undefined : priceCents(price));
    if (changed.is === "changed") notice = mine.changed(to, changed.hadAccount);
    else {
      // The move is under way from here on. If Stripe's form cannot be opened now, the page offers it again.
      notice = mine.said.started;
      stripePage = await moveLink(user, moveReturn()).catch((error) => {
        console.error("[profiles] Stripe's form for a move could not be opened", error instanceof Error ? error.name : "error");
        return null;
      });
    }
  } catch (error) {
    notice = countryProblemSaid(error, mine.language);
  }
  if (stripePage) redirect(stripePage);
  back(notice, "profile");
}

/** Where Stripe sends a host back after the form for the new account of her move. */
function moveReturn() {
  const base = publicAppUrl();
  return { returnUrl: `${base}/host/move-return`, refreshUrl: `${base}/host/move-return?again=1` };
}

/** "Continue at Stripe": Stripe's form for the new payout account of the move that is under way. */
export async function continueMove() {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let stripePage: string;
  try {
    stripePage = await moveLink(user, moveReturn());
  } catch (error) {
    if (error instanceof ProfileError || error instanceof PayoutSetupError) back(countryRefusalSaid(error, language), "profile");
    console.error("[profiles] Stripe's form for a move could not be opened", error instanceof Error ? error.name : "error");
    back(words(language, "payout-refusals").notStarted, "profile");
  }
  redirect(stripePage);
}

/** "Cancel the move". Also for a paused account: it only undoes. */
export async function cancelMoveAction() {
  const user = await requireUser("/host");
  const mine = await countrySaid();
  let notice: string;
  try {
    notice = (await cancelMove(user.id)) ? mine.said.cancelled : mine.refusals.noMove;
  } catch (error) {
    notice = countryProblemSaid(error, mine.language);
  }
  back(notice, "profile");
}

/**
 * Stripe's form for a payout account a host had before she moved, so that she can put its bank details right
 * (a payment to that bank can still come back). Only one of her own earlier accounts, found by the row's ID.
 */
export async function openEarlierAccount(formData: FormData) {
  const user = await requireActiveUser();
  // "Stripe's form could not be opened just now. …": the sentence payout setup is refused with, said as it is.
  const notStarted = words(await viewerLanguage(), "payout-refusals").notStarted;
  const id = String(formData.get("earlier") ?? "");
  const earlier = (await earlierAccountsOf(user.id)).find((one) => one.id === id);
  if (!earlier) back(notStarted, "paid");
  const base = publicAppUrl();
  const stripePage = await payoutSetupLink(earlier.accountId, { returnUrl: `${base}${hostPartAddress("paid", "")}`, refreshUrl: `${base}${hostPartAddress("paid", "")}` }).catch((error) => {
    console.error("[profiles] Stripe's form for an earlier payout account could not be opened", error instanceof Error ? error.name : "error");
    return null;
  });
  if (!stripePage) back(notStarted, "paid");
  redirect(stripePage);
}

export async function saveProfile(formData: FormData) {
  const user = await requireActiveUser();
  const mine = await hostProfileSaid();
  let notice: string;
  try {
    await updateHostProfile(user.id, {
      displayName: String(formData.get("displayName") ?? ""),
      about: String(formData.get("about") ?? ""),
      pricePer15Cents: priceCents(formData.get("price")),
      // Sent only where the form drew the choice (plans/182, part 4).
      priceCurrency: formData.has("priceCurrency") ? String(formData.get("priceCurrency")) : undefined,
      languages: tickedLanguages(formData),
      // Business or private, when the form asked it (it always does; a form from before this existed does not).
      sellerKind: formData.has("sellerKind") ? String(formData.get("sellerKind")) : undefined,
    });
    notice = mine.said.saved;
  } catch (error) {
    notice = problemSaid(error, mine.language);
  }
  back(notice, "profile");
}

/**
 * The box at the top of the Hosting page: a host accepts the Host Agreement and says business or private (plans/46, decision 8).
 * Also for a paused account, the one step on this page that is: see `answerHostBox`.
 */
export async function answerHostBoxAction(formData: FormData) {
  const user = await requireUser();
  const language = await viewerLanguage();
  // The box was drawn for one account, and its button accepts documents with no tick (plans/181, part 2): a page
  // left open while someone else signed in in this browser accepts nothing for that other account.
  if (formData.get("owner") !== user.id) back(words(language, "following").wentWrong);
  let notice: string;
  try {
    await answerHostBox(user.id, { sellerKind: String(formData.get("sellerKind") ?? ""), agreements: readShown(formData.get("shown")) });
    notice = words(language, "hosting").boxSaved;
  } catch (error) {
    notice = problemSaid(error, language);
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
  // What the press answers, and what it is refused with, in her language (plans/171, part 3, piece 3r): the areas "calls-pause" and "calls-pause-refusals".
  const language = await viewerLanguage();
  let notice: string;
  try {
    const { membersTold } = await takeCallsAgain({ hostId: user.id, by: "host", now: new Date() });
    notice = takingAgainSaid(words(language, "calls-pause"), membersTold > 0);
  } catch (error) {
    if (!(error instanceof MissedCallsError)) throw error;
    notice = refusalSaid(error, language);
  }
  redirect(withNotice(to, notice));
}

/** She chooses how her page stands: public, unlisted or hidden (plans/188-unlisted-page.md). Anything else changes nothing. */
export async function setVisibility(formData: FormData) {
  const user = await requireActiveUser();
  const to = formData.get("to");
  if (!isPageVisibility(to)) back("", "profile");
  await setPageVisibility(user.id, to);
  const mine = await hostProfileSaid();
  back(mine.visibilityNow(to), "profile");
}

/** The slide "Show my new videos on Connect" under a confirmed account (plans/103-new-videos-as-posts.md). */
export async function setVideos(formData: FormData) {
  const user = await requireActiveUser();
  const network = String(formData.get("network") ?? "");
  let notice: string;
  // What a step answers is said in the reader's language, and travels in the address so (plans/171, piece 3e).
  const mine = await accountsSaid();
  try {
    const { outcome } = await switchVideos(user.id, network, formData.get("on") === "1");
    const [account] = await db
      .select({ nameKey: schema.socialAccounts.nameKey })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.userId, user.id), eq(schema.socialAccounts.network, network)));
    notice = mine.slideMoved(outcome, isPostNetwork(network) ? NETWORK_NAMES[network] : network, account?.nameKey ?? "", signInOnFor(network));
  } catch (error) {
    notice = problemSaid(error, mine.language);
  }
  back(notice, "social");
}

/** "Save" in the part "My intro video" (plans/136-host-intro-video.md). Everything is decided in saveIntroVideo. */
export async function saveIntro(formData: FormData) {
  const user = await requireActiveUser();
  // Pressed on her own page, where "Add my intro video" opens in place (the founder, 29 December 2026): she comes
  // back to that page. A page left open while someone else signed in in this browser saves nothing for that other account.
  const onHerPage = formData.get("from") === "page";
  if (onHerPage && formData.get("owner") !== user.id) redirect("/");
  let notice: string;
  let saved = false;
  const mine = await accountsSaid();
  try {
    const { outcome, name } = await saveIntroVideo({ userId: user.id, link: String(formData.get("link") ?? "") });
    notice = mine.introOutcome(outcome, name);
    saved = outcome === "saved";
  } catch (error) {
    notice = problemSaid(error, mine.language);
  }
  // Saved: her page shows the video in that very place. Refused: the part is open again, with what was wrong.
  const herPage = onHerPage ? await ownPageAfterIntro(user.id, notice, !saved) : null;
  if (herPage) redirect(herPage);
  back(notice, "intro");
}

/** "Remove" there. */
export async function removeIntro() {
  const user = await requireActiveUser();
  let notice: string;
  const mine = await accountsSaid();
  try {
    await removeIntroVideo(user.id);
    notice = mine.intro.removed;
  } catch (error) {
    notice = problemSaid(error, mine.language);
  }
  back(notice, "intro");
}

export async function removeSocial(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  const mine = await accountsSaid();
  // Her profile photo goes with the account it came from (plans/29). Then she lands in "My photo", open, where
  // choosing another is one press away (the founder, 30 December 2026: "Right after unlinking"); never a step
  // before the unlinking, which a photo check that fails would then stand in the way of.
  let photoGone = false;
  try {
    // What went is told by the step itself: no question of its own that could fail, or see another tab's change.
    const gone = await removeSocialName(user.id, String(formData.get("id") ?? ""));
    notice = gone ? mine.unlinked(isNetwork(gone.network) ? NETWORKS[gone.network].label : gone.network) : mine.accounts.removed;
    photoGone = gone?.photoGone ?? false;
  } catch (error) {
    notice = problemSaid(error, mine.language);
  }
  // (`gone=1` only tells the page to bring "My photo" to the top and to say what changed; it carries no right.)
  if (photoGone) redirect(hostPartAddress("photo", notice).replace("#", "&gone=1#"));
  back(notice, "social");
}

/** "Use as my heading": which account counts, and that it is hers, is decided in chooseHeading. */
export async function pickHeading(formData: FormData) {
  const user = await requireActiveUser();
  let notice: string;
  const mine = await accountsSaid();
  try {
    await chooseHeading(user.id, String(formData.get("id") ?? ""));
    notice = mine.accounts.headingChanged;
  } catch (error) {
    notice = problemSaid(error, mine.language);
  }
  back(notice, "social");
}

/**
 * A host's photo stands on the Hosting page and on the Account page (src/components/photo-part.tsx), and on
 * "Connect and verify my accounts" of `/start` once she has an account (src/app/start/start-photo.tsx). The form says
 * which of the three it was pressed on, and she comes back there. Only ever one of these pages of our own.
 * Someone with no host profile has it on the Account page only.
 */
const photoPage = (formData: FormData) => photoPageOf(formData.get("back"));

/**
 * "Use my Instagram photo", "Use my YouTube photo" and "Update" (plans/29, plans/129). The person is the one
 * logged in, never taken from the form; the network's name is checked here. Everything else is decided in takePhoto.
 */
export async function usePhoto(formData: FormData) {
  const page = photoPage(formData);
  const user = await requireActiveUser(page);
  let notice: string;
  // Said in the reader's language, and it travels in the address so (plans/171, piece 3f).
  const language = await viewerLanguage();
  try {
    const network = formData.get("network");
    // (YouTube's button is out of sight while it is switched off; a press that comes anyway starts nothing.)
    if (network !== "instagram" && !(network === "youtube" && youtubePhotoOn())) throw new ProfileError(PHOTO_REFUSALS.chooseAccount);
    notice = photoNotice(await takePhoto({ userId: user.id, network }), network, language);
  } catch (error) {
    notice = problemSaid(error, language);
  }
  // A photo that passed has no sentence, so the address she is sent to can be the one she is on already (only
  // "#photo" is new). Next then keeps what it has drawn, old photo and all, unless it is told the page changed.
  // (Always: an address with the same sentence as last time is one she has been on, too.)
  revalidatePath(page);
  redirect(photoAddress(page, notice));
}

/** The host removes their photo. Their page shows the letter again. */
export async function removeOwnPhoto() {
  const user = await requireActiveUser();
  let notice: string;
  const language = await viewerLanguage();
  const said = words(language, "photo");
  try {
    notice = (await removePhoto({ userId: user.id, now: new Date() })) ? said.removed : said.noneToRemove;
  } catch (error) {
    notice = problemSaid(error, language);
  }
  redirect(photoAddress("/host", notice));
}

/**
 * "Connect my Instagram": sends the person to Meta to log in there and share their Instagram
 * account. A host presses it on her Hosting page, anyone else in the photo part of the Account page
 * (plans/129-customers-connect-accounts.md); the same holds for TikTok and YouTube below. A note of who started is kept in a cookie only this server can read and that is sent
 * only to the return address.
 */
export async function connectInstagram(sent?: unknown) {
  const user = await requireActiveUser();
  if (notOwnStartForm(sent, user.id)) return staleStartForm();
  const settings = instagramSettings();
  if (!settings) return notConnected(user.id, await notSwitchedOn("instagram"));
  const login = startInstagramLogin({ userId: user.id, now: new Date(), settings });
  // Pressed on `/start`: the sign-in comes back there (plans/181; the same for YouTube and TikTok below).
  noteStartBack(await cookies(), "instagram", sent, login.maxAgeSeconds);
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
export async function useTikTokPhoto(formData: FormData) {
  const page = photoPage(formData);
  const user = await requireActiveUser(page);
  const settings = tiktokSettings();
  // Said in the reader's language (plans/171, piece 3f). "Connecting with TikTok is not switched on yet." is the accounts' sentence.
  const language = await viewerLanguage();
  if (!settings) redirect(photoAddress(page, await notSwitchedOn("tiktok")));
  let login: Awaited<ReturnType<typeof startTikTokPhoto>>;
  try {
    login = await startTikTokPhoto({ userId: user.id, now: new Date(), settings });
  } catch (error) {
    redirect(photoAddress(page, problemSaid(error, language)));
  }
  if ("refused" in login) redirect(photoAddress(page, photoNotice({ outcome: login.refused }, "tiktok", language)));
  let noteKept = true;
  try {
    const jar = await cookies();
    // "lax" is what lets a cookie come back when TikTok returns the host to us.
    const kept = { httpOnly: true, secure: true, sameSite: "lax", path: TIKTOK_COOKIE_PATH, maxAge: login.maxAgeSeconds } as const;
    jar.set(TIKTOK_COOKIE, login.note, kept);
    // Which page she pressed the button on, for the return address: set for the Account page and for `/start`, and
    // taken away for the Hosting page, so that one left over from an unfinished sign-in is not read.
    if (page === "/account") jar.set(TIKTOK_BACK_COOKIE, "account", kept);
    else if (page === "/start") jar.set(TIKTOK_BACK_COOKIE, "start", kept);
    else jar.delete({ name: TIKTOK_BACK_COOKIE, path: TIKTOK_COOKIE_PATH });
  } catch (error) {
    // The try is written, but the host cannot be sent to TikTok with its note: the try is ended again, so that a
    // second press is not told to "finish at TikTok".
    console.error("[profiles] the note of a photo's sign-in could not be kept", error instanceof Error ? error.name : "error");
    noteKept = false;
    await giveUpTikTokPhoto({ userId: user.id, tryId: login.tryId, now: new Date() }).catch(() => undefined);
  }
  if (!noteKept) redirect(photoAddress(page, photoNotice({ outcome: "failed" }, "tiktok", language)));
  redirect(login.url);
}

/**
 * "Connect my YouTube" (plans/104-connect-your-youtube.md): sends the host to Google to sign in there and
 * allow Connect to see her YouTube account. A note of who started is kept in a cookie only this server can
 * read and that is sent only to the return address.
 */
export async function connectYouTube(sent?: unknown) {
  const user = await requireActiveUser();
  // (A form of her own page, drawn for another account: nothing starts, and that page is not hers to come back to.)
  if (notOwnStartForm(sent, user.id)) return sent instanceof FormData && sent.get("from") === "page" ? redirect("/") : staleStartForm();
  const settings = youtubeSettings();
  if (!settings) return notConnected(user.id, await notSwitchedOn("youtube"));
  const login = startYouTubeLogin({ userId: user.id, now: new Date(), settings });
  noteStartBack(await cookies(), "youtube", sent, login.maxAgeSeconds);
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
 * "Connect my TikTok": sends the host to TikTok to log in there. A note of who started is kept
 * in a cookie only this server can read and that is sent only to the return address.
 */
export async function connectTikTok(sent?: unknown) {
  const user = await requireActiveUser();
  if (notOwnStartForm(sent, user.id)) return staleStartForm();
  const settings = tiktokSettings();
  if (!settings) return notConnected(user.id, await notSwitchedOn("tiktok"));
  const login = startTikTokLogin({ userId: user.id, now: new Date(), settings });
  noteStartBack(await cookies(), "tiktok", sent, login.maxAgeSeconds);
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
