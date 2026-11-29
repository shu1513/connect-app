/**
 * Hosting, for the phone app (plans/45-phone-apps/14-becoming-a-host.md): what the website's
 * Hosting page reads, gathered field by field, and what its forms check before they send.
 *
 * It only reads, and writes nothing (the website's helper for a host's settings makes their row
 * on first use, and its page asks Stripe afresh: this does neither, so the payout account's
 * state is what was last known). It never reads a project, earnings or a membership, and never
 * hands on the reason a person at Connect typed when a profile was declined or suspended.
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { acceptedHostAgreementBefore, holdsHostAgreement, type Shown } from "@/legal/accept";
import { comingVersions, dayInWords } from "@/legal/notices";
import { agreementsToAccept, versionHref } from "@/legal/versions";
import { hoursAndTimeOff } from "@/lib/booking/calendar";
import { formatMoney } from "@/lib/payments/access";
import { topPriceOf } from "@/lib/payments/pricing";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { stripeConfigured } from "@/lib/payments/stripe";
import { HOST_COUNTRIES, hostCountryName } from "@/lib/profiles/countries";
import { HANDLE_MAX, HANDLE_MIN } from "@/lib/profiles/handles";
import { CANCEL_RULE_LABEL, COMING_AGREEMENT_LINK, comingAgreementWords, gettingStarted, hostBoxWords, HOSTING_WORDS, topPriceWords } from "@/lib/profiles/hosting-words";
import { HOST_LANGUAGES, languageNames, MAX_LANGUAGES } from "@/lib/profiles/languages";
import { ABOUT_MAX, NAME_MAX, NAME_MIN, sellerKindOf } from "@/lib/profiles/profiles";
import { identityState } from "@/lib/safety/identity";
import { shownFrom } from "./shown";
import type { AppHosting, AppHostingStep } from "./types";

/** Where each step of "Getting started" is done from the app: its own screens, or the website while a screen is not built. */
const WHERE: Record<string, AppHostingStep["where"]> = { profile: "profile", identity: "identity", account: "website", approval: null, payouts: "website", calendar: "website" };

export async function hostingFor(person: { id: string; name: string; paused: boolean }, now: Date = new Date()): Promise<AppHosting> {
  const [[profile], [settings], identity, confirmed, { hours }] = await Promise.all([
    db.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, person.id)),
    db.select({ payoutsReady: schema.hostSettings.payoutsReady, freeCancelMinutes: schema.hostSettings.freeCancelMinutes, verifiedOnly: schema.hostSettings.verifiedOnly }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, person.id)),
    identityState(person.id),
    db.select({ id: schema.socialAccounts.id }).from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, person.id), isNotNull(schema.socialAccounts.confirmedAt))).limit(1),
    hoursAndTimeOff(person.id, now),
  ]);
  const sellerKind = profile ? sellerKindOf(profile) : null;
  const holdsAgreement = profile ? await holdsHostAgreement(person.id, now) : true;
  const boxNeeded = Boolean(profile) && (!holdsAgreement || sellerKind === null);
  const agreementOnly = Boolean(profile) && !holdsAgreement && sellerKind !== null;

  const boxWords = boxNeeded ? hostBoxWords({ agreementOnly, acceptedBefore: agreementOnly ? await acceptedHostAgreementBefore(person.id) : false }) : null;

  const steps = gettingStarted({
    status: profile?.status ?? null,
    identityPassed: identity.passed,
    proven: confirmed.length > 0,
    paid: profile ? profile.pricePer15Cents > 0 : false,
    payoutsReady: Boolean(settings?.payoutsReady) && stripeConfigured(),
    hasHours: hours.length > 0,
  });

  return {
    paused: person.paused ? HOSTING_WORDS.paused : null,
    start: steps.every((step) => step.done)
      ? null
      : {
          title: HOSTING_WORDS.startTitle,
          intro: HOSTING_WORDS.startIntro,
          // (The payout account's state is what Connect last knew: this reading does not ask Stripe afresh.)
          steps: steps.map((step) => ({ key: step.key, done: step.done, words: step.text, note: step.key === "payouts" ? HOSTING_WORDS.payoutsLastKnown : (step.note ?? null), where: step.done ? null : (WHERE[step.key] ?? null) })),
          onWebsite: HOSTING_WORDS.onWebsite,
        },
    agreements: agreementsToAccept("hosting", now).map(({ name, title, version, href }) => ({ name, title, version, href })),
    // The Hosting page's own filter, in fixed words: the version's summary is free text and stays on the website.
    coming: comingVersions(now)
      .filter((one) => one.name === "host-agreement")
      .map(({ name, version }) => ({ name, version: version.version, words: comingAgreementWords(dayInWords(version.effectiveFrom), Boolean(profile)), link: COMING_AGREEMENT_LINK, href: versionHref(name, version.version) })),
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
          handle: profile.handle,
          country: hostCountryName(profile.country),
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
      countries: HOST_COUNTRIES.map((country) => ({ value: country.code, label: country.name })),
      countryHint: HOSTING_WORDS.countryHint,
      languages: HOST_LANGUAGES.map((language) => ({ value: language.code, label: language.name })),
      languagesMost: MAX_LANGUAGES,
      languagesNone: HOSTING_WORDS.languagesNone,
      price: {
        label: HOSTING_WORDS.priceLabel,
        // A new form starts at $20; a host from before free calls were taken away is shown the lowest price.
        start: profile ? (Math.max(profile.pricePer15Cents, 500) / 100).toFixed(2) : "20.00",
        notes: profile ? [...(profile.topPricePer15Cents !== null ? [topPriceWords(formatMoney(topPriceOf(profile)))] : []), ...(profile.pricePer15Cents === 0 ? [HOSTING_WORDS.freeNoMore] : [])] : [],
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
