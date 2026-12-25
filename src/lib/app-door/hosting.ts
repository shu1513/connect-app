/**
 * Hosting, for the phone app (plans/45-phone-apps/14-becoming-a-host.md): what the website's
 * Hosting page reads, gathered field by field, and what its forms check before they send.
 *
 * It only reads, and writes nothing (the website's helper for a host's settings makes their row
 * on first use, and its page asks Stripe afresh: this does neither, so the payout account's
 * state is what was last known). It never reads a project, earnings or a membership, and never
 * hands on the reason a person at Connect typed when a profile was declined or suspended.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { acceptedHostAgreementBefore, holdsHostAgreement, hostBoxAgreements, type Shown } from "@/legal/accept";
import { agreementsToAccept } from "@/legal/versions";
import { hasHours } from "@/lib/booking/calendar";
import { formatMoney } from "@/lib/payments/access";
import { EXAMPLE_PRICE_PER_15_CENTS, feeExampleWords, feeShortWords } from "@/lib/payments/fee-parts";
import { feeWordsViewFor } from "@/lib/payments/pay-way";
import { ownCurrencyWords, signUpCountryNotes } from "@/lib/profiles/currency-words";
import { MIN_PRICE_PER_15_CENTS, topPriceOf } from "@/lib/payments/pricing";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { hostCountries, hostCountryName } from "@/lib/profiles/countries";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { guessHostCountry } from "@/lib/profiles/country-guess";
import { headingChoice } from "@/lib/profiles/heading";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { HANDLE_MAX, HANDLE_MIN } from "@/lib/profiles/handles";
import { bioSettings } from "@/lib/profiles/bio-check";
import { CANCEL_RULE_LABEL, COUNTRY_WORDS, gettingStarted, hostBoxWords, HOSTING_WORDS, MOVE_WORDS, moveUnderWay, topPriceWords } from "@/lib/profiles/hosting-words";
import { countryWayOf, moveCountries, settleMove, type CountryWay } from "@/lib/profiles/move";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { ownPhotoState } from "@/lib/profiles/photo";
import { PHOTO_WORDS } from "@/lib/profiles/photo-words";
import { HOST_LANGUAGES, languageNames, MAX_LANGUAGES } from "@/lib/profiles/languages";
import { ABOUT_MAX, countsForLive, isShownToOthers, NAME_MAX, NAME_MIN, sellerKindOf } from "@/lib/profiles/profiles";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { youtubePhotoOn } from "@/lib/profiles/youtube-photo";
import { YOUTUBE_CHANNEL } from "@/lib/posts/rules";
import { identityState } from "@/lib/safety/identity";
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { shownFrom } from "./shown";
import { callsPauseFor } from "./calls-pause";
import { videoSlidesFor } from "./posts";
import type { AppHosting, AppHostingAccounts, AppHostingIntro, AppHostingPhoto, AppHostingStep, AppHostVideosSlide, AppVideosSlide } from "./types";
import { canShowVideos, saidYes } from "@/lib/customer-videos/shown";
import { CUSTOMER_VIDEOS_WORDS } from "@/lib/home/customer-videos";
import { introVideoForHosting, introVideoOpen } from "@/lib/intro/intro";
import { INTRO } from "@/lib/intro/rules";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { accountsSaid, type AccountsSaid } from "@/lib/profiles/accounts-said";

type SocialAccount = typeof schema.socialAccounts.$inferSelect;

/** Where each step of "Getting started" is done from the app: its own screens ("website" is for a step whose screen is not built; none is left). */
const WHERE: Record<string, AppHostingStep["where"]> = { profile: "profile", identity: "identity", account: "accounts", approval: null, payouts: "payouts", calendar: "calendar" };

/**
 * `language`: the asker's (plans/171, piece 3e). Her accounts, her intro video and the slide of her videos are said
 * in it; the other parts of the answer say English until their own pieces.
 */
export async function hostingFor(person: { id: string; name: string; paused: boolean; timeZone?: string | null }, now: Date = new Date(), network: string | null = null, membersNamed = true, language: Language = ENGLISH): Promise<AppHosting> {
  // A move whose new payout account Stripe has finished checking is switched before anything is read, as on the
  // website's Hosting page (profiles/move.ts, plans/83 part 2). She is told in writing by that step.
  await settleMove(person.id);
  const [[profile], [settings], identity, socials, anyHours] = await Promise.all([
    db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, person.id)),
    db.select({ payoutsReady: schema.hostSettings.payoutsReady, freeCancelMinutes: schema.hostSettings.freeCancelMinutes, verifiedOnly: schema.hostSettings.verifiedOnly }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, person.id)),
    identityState(person.id),
    db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, person.id)).orderBy(schema.socialAccounts.network),
    hasHours(person.id, now),
  ]);
  const sellerKind = profile ? sellerKindOf(profile) : null;
  // The six countries of plans/78 are on the list unless the founder closed them (safety/switches.ts).
  const sixOpen = await sixCountriesOpen();
  // How she can change her country, as on the website (plans/83): at once while nothing has happened with money
  // (part 1), by a move after that (part 2), or not at the moment.
  const countryWay: CountryWay = profile ? await countryWayOf(person, profile.country) : { is: "none" };
  const toChoices = (countries: readonly { code: string; name: string }[]) => countries.map((country) => ({ value: country.code, label: country.name }));
  const holdsAgreement = profile ? await holdsHostAgreement(person.id, now) : true;
  // What is accepted with a tick: by someone who applies, the Host Agreement; in a host's box, also the Identity
  // Check Notice in effect if she passed the check under an earlier one (plans/62-stand-in-hosts.md, decision 19).
  const agreements = profile ? await hostBoxAgreements(person.id, now) : agreementsToAccept("hosting", now);
  const owesNotice = agreements.some((one) => one.name === "identity-check-notice");
  const boxNeeded = Boolean(profile) && (!holdsAgreement || sellerKind === null || owesNotice);
  const agreementOnly = Boolean(profile) && !holdsAgreement && sellerKind !== null;

  const boxWords = boxNeeded ? hostBoxWords({ agreementOnly, acceptedBefore: agreementOnly ? await acceptedHostAgreementBefore(person.id) : false, notice: !owesNotice ? undefined : holdsAgreement && sellerKind !== null ? "only" : "also" }) : null;

  const steps = gettingStarted({
    status: profile?.status ?? null,
    identityPassed: identity.passed,
    proven: socials.some(countsForLive),
    paused: person.paused,
    underage: identity.underage,
    paid: profile ? profile.pricePer15Cents > 0 : false,
    payoutsReady: Boolean(settings?.payoutsReady) && stripeConfigured(),
    hasHours: anyHours,
  });

  return {
    paused: person.paused ? HOSTING_WORDS.paused : null,
    callsPause: profile ? await callsPauseFor(person, membersNamed) : null,
    start: steps.every((step) => step.done)
      ? null
      : {
          title: HOSTING_WORDS.startTitle,
          intro: HOSTING_WORDS.startIntro,
          // (The payout account's state is what Connect last knew: this reading does not ask Stripe afresh.)
          steps: steps.map((step) => ({ key: step.key, done: step.done, words: step.text, note: step.key === "payouts" ? HOSTING_WORDS.payoutsLastKnown : (step.note ?? null), where: step.done ? null : (WHERE[step.key] ?? null) })),
          onWebsite: HOSTING_WORDS.onWebsite,
        },
    agreements: agreements.map(({ name, title, version, href }) => ({ name, title, version, href })),
    // Always empty since plan 91; the place stays for copies of the app that are already installed.
    coming: [],
    box: boxWords ? { title: boxWords.title, words: boxWords.text } : null,
    seller: {
      question: HOSTING_WORDS.sellerQuestion,
      choices: [
        { value: "private", label: HOSTING_WORDS.sellerPrivate },
        { value: "business", label: HOSTING_WORDS.sellerBusiness },
      ],
      hint: HOSTING_WORDS.sellerHint,
      chosen: sellerKind,
    },
    profile: profile
      ? {
          status: profile.status,
          words:
            profile.status === "pending"
              ? HOSTING_WORDS.pending
              : profile.status === "declined"
                ? HOSTING_WORDS.declined
                : profile.status === "suspended"
                  ? HOSTING_WORDS.suspended
                  : profile.hidden
                    ? HOSTING_WORDS.approvedHidden
                    : HOSTING_WORDS.approvedPublic,
          // What a person at Connect typed is never sent: only that there is a reason, and where it can be read.
          reason: (profile.status === "declined" || profile.status === "suspended") && profile.decidedReason ? HOSTING_WORDS.reasonElsewhere : null,
          page: profile.status === "approved" && !profile.hidden ? `/h/${profile.handle}` : null,
          // For "Share my link": the address the website's button of that name gives, and only for a page anyone can open (plans/70, choices N2 and O).
          shareUrl: profile.status === "approved" && !profile.hidden ? hostPageAddress(profile.handle) : null,
          handle: profile.handle,
          country: hostCountryName(profile.country),
          countryChange:
            countryWay.is === "at_once"
              ? { open: COUNTRY_WORDS.open, hint: sixOpen && !countryWay.anyWay ? `${COUNTRY_WORDS.hint} ${MOVE_WORDS.payoutsFirstHint}` : COUNTRY_WORDS.hint, choose: COUNTRY_WORDS.choose, button: COUNTRY_WORDS.button, sure: COUNTRY_WORDS.sure, countries: toChoices(hostCountries(sixOpen && countryWay.anyWay).filter((country) => country.code !== profile.country)), notes: signUpCountryNotes(sixOpen && countryWay.anyWay) }
              : countryWay.is === "move"
                ? { open: MOVE_WORDS.open, hint: MOVE_WORDS.hint, choose: COUNTRY_WORDS.choose, button: MOVE_WORDS.button, sure: MOVE_WORDS.sure, countries: toChoices(moveCountries(profile.country, sixOpen)), notes: signUpCountryNotes(sixOpen) }
                : null,
          countryFixed: countryWay.is === "moving" ? moveUnderWay(hostCountryName(profile.country), hostCountryName(countryWay.toCountry)) : countryWay.is === "refused" ? countryWay.words : COUNTRY_WORDS.fixed,
          move: countryWay.is === "moving" ? { goOn: person.paused ? null : MOVE_WORDS.goOn, cancel: MOVE_WORDS.cancel, cancelSure: MOVE_WORDS.cancelSure } : null,
          displayName: profile.displayName,
          about: profile.about,
          languages: profile.languages,
          languageNames: languageNames(profile.languages),
          hidden: profile.hidden,
          hide: profile.hidden ? HOSTING_WORDS.stopHiding : HOSTING_WORDS.hide,
        }
      : null,
    form: {
      // Someone who connected an account as a customer reads that it will be public (plans/129-customers-connect-accounts.md).
      intro: !profile && socials.some(countsForLive) ? `${HOSTING_WORDS.applyIntro} ${HOSTING_WORDS.applyConnected}` : HOSTING_WORDS.applyIntro,
      tick: HOSTING_WORDS.agreementTick,
      forGood: HOSTING_WORDS.handleForGood,
      name: { min: NAME_MIN, max: NAME_MAX, hint: "", start: profile ? profile.displayName : person.name },
      handle: { min: HANDLE_MIN, max: HANDLE_MAX, hint: HOSTING_WORDS.handleHint },
      about: { max: ABOUT_MAX },
      countries: hostCountries(sixOpen).map((country) => ({ value: country.code, label: country.name })),
      // Shown as soon as a country is picked, before she applies: the fee of the six (plans/78, part 6), and for every country abroad its currency.
      countryFees: signUpCountryNotes(sixOpen),
      countryHint: HOSTING_WORDS.countryHint,
      // Shown first to someone who applies: their own country, as far as it can be guessed. A host's country is on her profile.
      countryStart: profile ? null : guessHostCountry({ timeZone: person.timeZone ?? null, network, sixOpen }),
      countryStartNote: HOSTING_WORDS.countryGuessed,
      languages: HOST_LANGUAGES.map((language) => ({ value: language.code, label: language.name })),
      languagesMost: MAX_LANGUAGES,
      languagesNone: HOSTING_WORDS.languagesNone,
      price: {
        label: HOSTING_WORDS.priceLabel,
        // A new form starts at $20; a host from before free calls were taken away is shown the lowest price.
        start: profile ? (Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS) / 100).toFixed(2) : "20.00",
        // The fee in its two parts comes first (plans/78, part 1), for the price the field starts with: her saved price, or an example.
        notes: profile
          ? [
              // One line (the founder, 21 December 2026); the rates stand behind "Fees and how you are paid" on the earnings screen.
              feeShortWords(Math.max(profile.pricePer15Cents, MIN_PRICE_PER_15_CENTS), feeWordsViewFor(profile.country)),
              ...(ownCurrencyWords(profile.country) ? [ownCurrencyWords(profile.country)!] : []),
              ...(profile.topPricePer15Cents !== null ? [topPriceWords(formatMoney(topPriceOf(profile)))] : []),
              ...(profile.pricePer15Cents === 0 ? [HOSTING_WORDS.freeNoMore] : []),
            ]
          : [feeExampleWords(EXAMPLE_PRICE_PER_15_CENTS, { example: true })],
      },
    },
    rules: {
      cancel: {
        title: HOSTING_WORDS.cancelTitle,
        intro: HOSTING_WORDS.cancelIntro,
        choices: FREE_CANCEL_CHOICES_MINUTES.map((minutes) => ({ minutes, label: CANCEL_RULE_LABEL[minutes] })),
        chosen: settings?.freeCancelMinutes ?? 0,
        save: HOSTING_WORDS.cancelSave,
      },
      verified: {
        title: HOSTING_WORDS.verifiedTitle,
        label: HOSTING_WORDS.verifiedLabel,
        hint: `${HOSTING_WORDS.verifiedHint}${profile?.pricePer15Cents === 0 ? HOSTING_WORDS.verifiedFree : ""}`,
        on: Boolean(settings?.verifiedOnly),
      },
    },
    accounts: profile ? await accountsPart(person.id, socials, now, language) : null,
    photo: profile ? await photoOf(person.id, socials, true, language) : null,
  };
}

/**
 * A person's photo part for the app's Account screen: their accounts are read here. `host`: whether they have a host profile.
 * `language`: the asker's (plans/171, piece 3e): "Unlink" beside a connected account and its question are said in it;
 * the photo's own sentences say English until their piece (3f).
 */
export async function photoPartFor(userId: string, host: boolean, language: Language = ENGLISH): Promise<AppHostingPhoto> {
  return photoOf(userId, await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.userId, userId)), host, language);
}

/**
 * A person's photo as the app shows it: the website's photo part, with its sentences and the buttons there are
 * (plans/129-customers-connect-accounts.md: one part for everyone, as on the website). A button for each connected
 * account that can give a picture now. TikTok's needs a sign-in at TikTok each time, which the app opens in the
 * phone's browser sheet; only an account that has TikTok's number can be used that way, and for one from the days
 * of a code the app says that it is done on the website. Someone with no host profile reads who sees the photo,
 * and, with no such account connected, that connecting is done on the website.
 */
async function photoOf(userId: string, socials: SocialAccount[], host = true, language: Language = ENGLISH): Promise<AppHostingPhoto> {
  const { photo, locked } = await ownPhotoState(userId);
  // "Unlink" and "Unlink Instagram?" beside a connected account, in the asker's language (plans/171, piece 3e).
  const mine = host ? null : await accountsSaid(language);
  const confirmed = (network: string) => socials.find((social) => social.network === network && social.confirmedAt);
  const can = { instagram: Boolean(bioSettings().instagram), tiktok: tiktokSignInOn(), youtube: youtubePhotoOn() };
  const fromInstagram = can.instagram && Boolean(confirmed("instagram"));
  const tiktok = can.tiktok ? confirmed("tiktok") : undefined;
  const fromTikTok = Boolean(tiktok?.providerAccountId);
  const fromYouTube = can.youtube && YOUTUBE_CHANNEL.test(confirmed("youtube")?.providerAccountId ?? "");
  const label = (network: string) => (isNetwork(network) ? NETWORKS[network].label : network);
  const button = (network: string, words: string) => (photo?.network === network ? PHOTO_WORDS.update : words);
  // Said to someone with no host profile while a sign-in is set up and they have connected none of those accounts.
  // (Whether they have connected one, not whether its picture can be taken just now: with an account connected the
  // sentence would be untrue.)
  const connectedAny = ["instagram", "tiktok", "youtube"].some((network) => confirmed(network));
  const connectFirst = !host && !locked && (can.instagram || can.tiktok || can.youtube) && !connectedAny;
  return {
    title: PHOTO_WORDS.title,
    locked: locked ? PHOTO_WORDS.locked : null,
    // No sentence above the photo in the apps: none for a host (the founder, 15 December 2026) and none for anyone
    // else (the founder, 16 December 2026). An account is connected on the website only, and the website still says
    // there who sees it (plans/132). The key stays because the apps look for it.
    intro: "",
    id: locked ? null : (photo?.id ?? null),
    from: !photo ? [host ? PHOTO_WORDS.none : PHOTO_WORDS.noneForHosts] : photo.network === "upload" ? [] : [`From ${label(photo.network)} @${photo.sourceNameKey}.`],
    consent: { title: PHOTO_WORDS.consentTitle, words: PHOTO_WORDS.consent, agree: PHOTO_WORDS.agree, no: PHOTO_WORDS.notNow },
    upload: locked ? null : { label: `${photo ? PHOTO_WORDS.uploadAnother : PHOTO_WORDS.uploadFirst} ${PHOTO_WORDS.uploadKinds}`, fromPictures: PHOTO_WORDS.fromPictures, fromCamera: PHOTO_WORDS.fromCamera },
    instagram: !locked && fromInstagram ? button("instagram", PHOTO_WORDS.useInstagram) : null,
    youtube: !locked && fromYouTube ? button("youtube", PHOTO_WORDS.useYouTube) : null,
    tiktok: !locked && fromTikTok ? button("tiktok", PHOTO_WORDS.useTikTok) : null,
    remove: !locked && photo ? PHOTO_WORDS.remove : null,
    after: null,
    // (The line about TikTok is sent whenever a TikTok account is connected, as it always was: an app from before
    // the TikTok button knows no other way. An app that draws the button leaves the line out.)
    elsewhere: locked ? [] : [...(tiktok ? [host ? PHOTO_WORDS.tiktokOnWebsite : PHOTO_WORDS.tiktokOnWebsiteAccount] : []), ...(connectFirst ? [PHOTO_WORDS.connectOnWebsite] : [])],
    // The accounts someone with no host profile has connected, each with "Unlink", as on the website's Account
    // page (plans/137-disconnect-an-account.md). Also beside a locked photo: an account can still be taken away then.
    accounts: !mine
      ? []
      : socials
          .filter((social) => social.confirmedAt && isNetwork(social.network))
          .map((social) => ({ id: social.id, name: `${label(social.network)} @${social.nameKey}`, disconnect: mine.unlink, ask: mine.unlinkAsk(label(social.network)), hostVideos: hostVideosSlide(social) })),
  };
}

/**
 * The part "My intro video" as the app shows it (plans/136-host-intro-video.md, part 3): the website's part, with
 * its sentences. The link is pasted in the app. A YouTube channel is connected on the website, as every account is.
 */
async function introPart(userId: string, mine: AccountsSaid): Promise<AppHostingIntro> {
  const intro = await introVideoForHosting(userId);
  const youtubeOn = youtubeSignInOn();
  const own = mine.intro;
  // (Where two sentences are said one after the other, each is a whole sentence of its own, as on the website's
  // page, which draws them as two lines.)
  const note = !intro.channel
    ? youtubeOn
      ? mine.introConnectFirstApp
      : `${own.connectFirst} ${own.connectNotOpen}`
    : !introVideoOpen()
      ? own.notOpen
      : !intro.channel.hasNumber
        ? // A channel from the days of a code in the bio. While Google's sign-in is off there is no button to send her to.
          youtubeOn
          ? mine.introNeedsSignInApp
          : `${mine.introOutcome("needs_sign_in", intro.channel.nameKey)} ${own.connectNotOpen}`
        : null;
  return {
    title: own.title,
    about: own.about,
    form: note === null ? { label: own.linkLabel, hint: own.linkHint, button: mine.save, most: INTRO.linkMax } : null,
    note,
    set: intro.videoKey ? { words: own.isSet, remove: mine.remove } : null,
  };
}

/** Her accounts screen: the list, the slides under it and the part "My intro video", in the asker's language (plans/171, piece 3e). */
async function accountsPart(userId: string, socials: SocialAccount[], now: Date, language: Language): Promise<AppHostingAccounts> {
  const mine = await accountsSaid(language);
  return accountsOf(socials, await videoSlidesFor(userId, now, mine), await introPart(userId, mine), mine);
}

/**
 * A host's social media accounts as the app shows them: the website's list of connected accounts, with the buttons
 * beside each. An account is connected by signing in at its network (plans/106-sign-in-only.md). Where the website
 * has a button that leads there, the app says that this is done on the website for now (part 14b).
 */
/** A person's slide "Show my newest videos to hosts I book" for one linked account (plans/166, rules 1 to 4), or null where there is none. */
function hostVideosSlide(social: SocialAccount): AppHostVideosSlide | null {
  return canShowVideos(social) ? { label: CUSTOMER_VIDEOS_WORDS.slide, on: saidYes(social), channel: social.providerAccountId ?? "" } : null;
}

function accountsOf(socials: SocialAccount[], videoSlides: Map<string, AppVideosSlide>, introVideo: AppHostingIntro, mine: AccountsSaid): AppHostingAccounts {
  const said = mine.accounts;
  const label = (social: SocialAccount) => (isNetwork(social.network) ? NETWORKS[social.network].label : social.network);
  const introApp = say(said.introApp, { app: APP_NAME }, mine.language);
  const tiktokOn = tiktokSignInOn();
  const instagramOn = instagramSignInOn();
  const youtubeOn = youtubeSignInOn();
  // With two or more accounts, she can pick which one is her heading (plans/62-stand-in-hosts.md, "Heading choice").
  // (A YouTube channel whose name is not shown cannot be the heading: plans/136-host-intro-video.md, rule 12.)
  const heading = headingChoice(socials.filter(isShownToOthers));
  return {
    title: said.title,
    // One line and no more (the founder, 16 December 2026): where an account is connected, or that none can be
    // just now. The lines that said so once more for each network are gone; the key stays for the apps.
    intro: tiktokOn || instagramOn || youtubeOn ? introApp : said.none,
    elsewhere: [],
    // Only a confirmed account is listed: no other kind is made any more.
    list: socials
      .filter((social) => social.confirmedAt)
      .map((social) => ({
        id: social.id,
        name: `${label(social)}: @${social.nameKey}`,
        lines: [[!isShownToOthers(social) ? said.confirmedNotShown : countsForLive(social) ? said.confirmed : said.confirmedByHand]],
        code: null,
        ready: null,
        remove: mine.unlink,
        ask: mine.unlinkAsk(label(social)),
        // One whole sentence for a screen reader, with the account as the row names it.
        removeSays: mine.unlinkSays(`${label(social)}: @${social.nameKey}`),
        heading: heading?.current === social.id ? said.isHeading : null,
        asHeading: heading?.others.includes(social.id) ? said.asHeading : null,
        // The slide for her new videos (plans/103, part 3): under an account of a network the founder switched on.
        videos: videoSlides.get(social.network) ?? null,
        // Her own slide for the hosts SHE books as a customer (plans/166, rule 4): apart from the one above.
        hostVideos: hostVideosSlide(social),
      })),
    introVideo,
    hint: said.onePer,
    // For an app from before plans/106-sign-in-only.md (see the type): no network to choose and no letter to type.
    add: { network: say(said.onWebsiteOnly, { app: APP_NAME }, mine.language), networks: [], name: "", nameMost: 0, hint: said.onePer, button: said.title },
  };
}

/** Whether this person has a host profile: asked before the steps that need one. */
export async function hasProfile(userId: string): Promise<boolean> {
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  return Boolean(profile);
}

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);

/**
 * What the app sent for a profile, checked as the website's own form checks it before it sends
 * (a required field, a length, the handle as typed), and before anything is tidied. Gives back
 * the fields for the shared functions, or the sentence to show.
 */
export function profileFieldsFrom(sent: Record<string, unknown>, applying: boolean): { problem: string } | { displayName: string; about: string; price: unknown; languages: string[]; sellerKind: string; handle: string; country: string; agreements: Shown | null } {
  const displayName = text(sent.displayName);
  // A value of the wrong kind is refused, never read as empty: a malformed change must not wipe what is saved.
  if ((sent.about !== undefined && typeof sent.about !== "string") || !Array.isArray(sent.languages) || !sent.languages.every((one) => typeof one === "string")) return { problem: HOSTING_WORDS.needsYesOrNo };
  const about = text(sent.about) ?? "";
  if (displayName === null || displayName.length < NAME_MIN || displayName.length > NAME_MAX) return { problem: `Your display name must be ${NAME_MIN} to ${NAME_MAX} characters long.` };
  if (about.length > ABOUT_MAX) return { problem: `The "about" text can be up to ${ABOUT_MAX} characters.` };
  const handle = text(sent.handle) ?? "";
  if (applying && !new RegExp(`^[A-Za-z0-9_]{${HANDLE_MIN},${HANDLE_MAX}}$`).test(handle)) return { problem: HOSTING_WORDS.handleAsTyped };
  const languages = sent.languages as string[];
  return {
    displayName,
    about,
    price: typeof sent.price === "string" || typeof sent.price === "number" ? sent.price : "",
    languages,
    // Always sent on, also when missing: the shared function then says that it must be chosen. (An older form of
    // the website may leave it out; the app's never may.)
    sellerKind: text(sent.sellerKind) ?? "",
    handle,
    country: text(sent.country) ?? "",
    // The Host Agreement as the app showed it; nothing when its box was not ticked, whatever else was sent.
    agreements: sent.agreed === true ? shownFrom(sent.agreements) : null,
  };
}
