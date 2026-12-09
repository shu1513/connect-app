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
import { EXAMPLE_PRICE_PER_15_CENTS, feeExampleWords } from "@/lib/payments/fee-parts";
import { feeWordsViewFor } from "@/lib/payments/pay-way";
import { ownCurrencyWords, signUpCountryNotes } from "@/lib/profiles/currency-words";
import { topPriceOf } from "@/lib/payments/pricing";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { hostCountries, hostCountryName } from "@/lib/profiles/countries";
import { sixCountriesOpen } from "@/lib/safety/switches";
import { guessHostCountry } from "@/lib/profiles/country-guess";
import { headingChoice } from "@/lib/profiles/heading";
import { hostPageAddress } from "@/lib/profiles/host-page";
import { HANDLE_MAX, HANDLE_MIN } from "@/lib/profiles/handles";
import { bioSettings, isAutomatic } from "@/lib/profiles/bio-check";
import { ACCOUNT_CODE_UNTIL, ACCOUNT_WORDS, accountIntro, accountPutCode, accountWaiting, CANCEL_RULE_LABEL, COUNTRY_WORDS, gettingStarted, hostBoxWords, HOSTING_WORDS, MOVE_WORDS, moveUnderWay, topPriceWords } from "@/lib/profiles/hosting-words";
import { countryWayOf, moveCountries, settleMove, type CountryWay } from "@/lib/profiles/move";
import { instagramSignInOn } from "@/lib/profiles/instagram";
import { ownPhotoState } from "@/lib/profiles/photo";
import { PHOTO_WORDS, photoIntro } from "@/lib/profiles/photo-words";
import { HOST_LANGUAGES, languageNames, MAX_LANGUAGES } from "@/lib/profiles/languages";
import { ABOUT_MAX, countsForLive, NAME_MAX, NAME_MIN, sellerKindOf } from "@/lib/profiles/profiles";
import { isNetwork, NETWORKS } from "@/lib/profiles/social";
import { tiktokSignInOn } from "@/lib/profiles/tiktok";
import { youtubeSignInOn } from "@/lib/profiles/youtube";
import { identityState } from "@/lib/safety/identity";
import { shownFrom } from "./shown";
import { callsPauseFor } from "./calls-pause";
import { videoSlidesFor } from "./posts";
import type { AppHosting, AppHostingAccounts, AppHostingPhoto, AppHostingStep, AppPart, AppVideosSlide } from "./types";

type SocialAccount = typeof schema.socialAccounts.$inferSelect;

/** Where each step of "Getting started" is done from the app: its own screens ("website" is for a step whose screen is not built; none is left). */
const WHERE: Record<string, AppHostingStep["where"]> = { profile: "profile", identity: "identity", account: "accounts", approval: null, payouts: "payouts", calendar: "calendar" };

export async function hostingFor(person: { id: string; name: string; paused: boolean; timeZone?: string | null }, now: Date = new Date(), network: string | null = null, membersNamed = true): Promise<AppHosting> {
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
          // For "Share your link": the address the website's button of that name gives, and only for a page anyone can open (plans/70, choices N2 and O).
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
      intro: HOSTING_WORDS.applyIntro,
      tick: HOSTING_WORDS.agreementTick,
      forGood: HOSTING_WORDS.handleForGood,
      name: { min: NAME_MIN, max: NAME_MAX, hint: HOSTING_WORDS.displayNameHint, start: profile ? profile.displayName : person.name },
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
        start: profile ? (Math.max(profile.pricePer15Cents, 500) / 100).toFixed(2) : "20.00",
        // The fee in its two parts comes first (plans/78, part 1), for the price the field starts with: her saved price, or an example.
        notes: profile
          ? [
              feeExampleWords(Math.max(profile.pricePer15Cents, 500), { example: profile.pricePer15Cents === 0, view: feeWordsViewFor(profile.country) }),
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
    accounts: profile ? accountsOf(socials, now, await videoSlidesFor(person.id, now)) : null,
    photo: profile ? await photoOf(person.id, socials) : null,
  };
}

/**
 * A host's photo as the app shows it: the website's photo section, with its sentences and the
 * buttons there are. Taking the picture from TikTok needs a sign-in at TikTok each time, which the
 * app does not have yet (part 14b): the app says that this is done on the website for now.
 */
async function photoOf(userId: string, socials: SocialAccount[]): Promise<AppHostingPhoto> {
  const { photo, locked } = await ownPhotoState(userId);
  const fromInstagram = Boolean(bioSettings().instagram) && socials.some((social) => social.network === "instagram" && social.confirmedAt);
  const fromTikTok = tiktokSignInOn() && socials.some((social) => social.network === "tiktok" && social.confirmedAt);
  const label = (network: string) => (isNetwork(network) ? NETWORKS[network].label : network);
  return {
    title: PHOTO_WORDS.title,
    locked: locked ? PHOTO_WORDS.locked : null,
    intro: photoIntro({ instagram: Boolean(bioSettings().instagram) }),
    id: locked ? null : (photo?.id ?? null),
    from: !photo ? [PHOTO_WORDS.none] : photo.network === "upload" ? [`${PHOTO_WORDS.uploaded} `, { time: photo.takenAt.toISOString() }, "."] : [`From ${label(photo.network)} @${photo.sourceNameKey}, ${PHOTO_WORDS.taken} `, { time: photo.takenAt.toISOString() }, "."],
    consent: { title: PHOTO_WORDS.consentTitle, words: PHOTO_WORDS.consent, agree: PHOTO_WORDS.agree, no: PHOTO_WORDS.notNow },
    upload: locked ? null : { label: `${photo ? PHOTO_WORDS.uploadAnother : PHOTO_WORDS.uploadFirst} ${PHOTO_WORDS.uploadKinds}`, fromPictures: PHOTO_WORDS.fromPictures, fromCamera: PHOTO_WORDS.fromCamera },
    instagram: !locked && fromInstagram ? (photo?.network === "instagram" ? PHOTO_WORDS.update : PHOTO_WORDS.useInstagram) : null,
    remove: !locked && photo ? PHOTO_WORDS.remove : null,
    after: !locked && photo ? `${photo.network !== "upload" ? PHOTO_WORDS.updateFetches : ""}${PHOTO_WORDS.staysUntil}` : null,
    elsewhere: !locked && fromTikTok ? [PHOTO_WORDS.tiktokOnWebsite] : [],
  };
}

/**
 * A host's social media accounts as the app shows them: the website's list, with its sentences
 * for where each one stands, and its form for adding one. Where the website has a button that
 * leads to TikTok or Meta, the app says that this is done on the website for now (part 14b).
 */
function accountsOf(socials: SocialAccount[], now: Date, videoSlides: Map<string, AppVideosSlide>): AppHostingAccounts {
  const checks = bioSettings();
  const tiktokOn = tiktokSignInOn();
  const instagramOn = instagramSignInOn();
  // A YouTube channel while "Connect your YouTube" is on (plans/104-connect-your-youtube.md): the same as TikTok.
  const youtubeOn = youtubeSignInOn();
  /** The networks that are proven by signing in, and the app's sentence for each: that is done on the website for now. */
  const onWebsite: Partial<Record<string, string>> = { ...(tiktokOn ? { tiktok: ACCOUNT_WORDS.tiktokOnWebsite } : {}), ...(youtubeOn ? { youtube: ACCOUNT_WORDS.youtubeOnWebsite } : {}) };
  // With two or more accounts that count, she can pick which one is her heading (plans/62-stand-in-hosts.md, "Heading choice").
  const heading = headingChoice(socials);
  return {
    title: ACCOUNT_WORDS.title,
    intro: accountIntro(youtubeOn),
    elsewhere: [...(tiktokOn ? [ACCOUNT_WORDS.tiktokOnWebsite] : []), ...(youtubeOn ? [ACCOUNT_WORDS.youtubeOnWebsite] : []), ...(instagramOn ? [ACCOUNT_WORDS.instagramElsewhere] : [])],
    list: socials.map((social) => {
      const expired = social.codeExpiresAt <= now;
      // Connect looks itself (Instagram and YouTube, when their settings are there), or the founder does.
      const automatic = isAutomatic(social.network, checks);
      // TikTok or YouTube while its sign-in is on: no code and no "I've done it".
      const elsewhere = onWebsite[social.network];
      const bySignIn = elsewhere !== undefined;
      const wantsCode = !social.confirmedAt && !expired && !(bySignIn && (!social.claimedAt || automatic)) && !(social.claimedAt && !automatic);
      const lines: AppPart[][] = social.confirmedAt
        ? [[social.providerAccountId ? ACCOUNT_WORDS.confirmedBySignIn : social.confirmedBy ? ACCOUNT_WORDS.confirmedByHand : ACCOUNT_WORDS.confirmed]]
        : bySignIn && (expired || !social.claimedAt || automatic)
          ? [[elsewhere]]
          : expired
            ? [[ACCOUNT_WORDS.expired]]
            : social.claimedAt && !automatic
              ? [[accountWaiting(social.code, social.network)], ...(bySignIn ? [[elsewhere]] : [])]
              : [[accountPutCode(social.network)], [`${ACCOUNT_CODE_UNTIL} `, { time: social.codeExpiresAt.toISOString() }, `.${automatic && social.network === "instagram" ? ACCOUNT_WORDS.creatorOnly : ""}`]];
      if (instagramOn && social.network === "instagram" && !social.confirmedAt) lines.push([ACCOUNT_WORDS.instagramOnWebsite]);
      return {
        id: social.id,
        name: `${isNetwork(social.network) ? NETWORKS[social.network].label : social.network}: @${social.nameKey}`,
        lines,
        code: wantsCode ? social.code : null,
        ready: !social.confirmedAt && !expired && !bySignIn && (automatic || !social.claimedAt) ? (automatic ? ACCOUNT_WORDS.checkNow : ACCOUNT_WORDS.doneIt) : null,
        remove: ACCOUNT_WORDS.remove,
        heading: heading?.current === social.id ? ACCOUNT_WORDS.isHeading : null,
        asHeading: heading?.others.includes(social.id) ? ACCOUNT_WORDS.asHeading : null,
        // The slide for her new videos (plans/103, part 3): under a confirmed account of a network the founder switched on.
        videos: social.confirmedAt ? (videoSlides.get(social.network) ?? null) : null,
      };
    }),
    add: {
      network: ACCOUNT_WORDS.network,
      // A TikTok account cannot be typed in while it is proven by logging in at TikTok.
      networks: Object.entries(NETWORKS)
        .filter(([key]) => onWebsite[key] === undefined)
        .map(([key, rule]) => ({ value: key, label: rule.label })),
      name: ACCOUNT_WORDS.name,
      nameMost: ACCOUNT_NAME_MOST,
      hint: ACCOUNT_WORDS.onePer,
      button: ACCOUNT_WORDS.add,
    },
  };
}

/** The most a person may type for an account's name, as the website's field has it. */
export const ACCOUNT_NAME_MOST = 200;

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
  if (about.length > ABOUT_MAX) return { problem: `The "about" text can be at most ${ABOUT_MAX} characters.` };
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
