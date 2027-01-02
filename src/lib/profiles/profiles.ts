/**
 * Host profiles and social media names: everything that changes them goes
 * through here, so the rules are in one place. (Closing accounts is in closing.ts.)
 */
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { queueHostTakesCallsAgainEmail } from "@/lib/membership/emails";
import { lockCalendar } from "@/lib/membership/locks";
import { HOST_CALLS_PAUSE } from "@/lib/membership/rules";
import { memberPriceFloor } from "@/lib/membership/room";
import { cleanUpEndedMemberships, endMembershipsOf } from "@/lib/membership/state";
import { asPriceCurrency, hostPriceProblem, isPriceCurrency, priceLimitsOf, topPriceOf, topPriceProblem, type PriceCurrency } from "@/lib/payments/pricing";
import { recordAdminAction } from "@/lib/safety/audit";
import { identityState } from "@/lib/safety/identity";
import { acceptHostAgreementIn, acceptOwedIdentityNoticeIn, AgreementError, STALE_AGREEMENTS, type Shown } from "@/legal/accept";
import { RULES } from "@/lib/terms";
import { sixCountriesOpen, switches } from "@/lib/safety/switches";
import { HOME_COUNTRY, isHostCountry } from "./countries";
import { queueAccountTakenOffEmail, queueProfileDecisionEmail, queueTopPriceEmail } from "./emails";
import { HANDLE_MAX, HANDLE_MIN, handleKey, handleProblem, handleShapeProblem, suggestedHandle, tidyHandle } from "./handles";
import { noteHostActive } from "./last-active";
import { chooseAccount, type SharedAccount } from "./instagram";
import { chosenLanguages } from "./languages";
import { dropPhotoIfSourceGone } from "./photo-steps";
import { dropSourcesIfAccountGone, openSourceInStep, setSourceOn, sourceIsAnothers, sourceOfSignedInStep } from "@/lib/posts/sources";
import { isAccountKey, isPostNetwork } from "@/lib/posts/rules";
import { YOUTUBE_INTRO } from "@/lib/intro/rules";
import { isNetwork, lastingAddress, NETWORKS, readSocialName, type Network } from "./social";
import { ACCOUNTS_REFUSALS } from "./accounts-refusals";
import { moneyText } from "@/lib/format";
import { hourOf } from "@/lib/home/hourly-price";
import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import type { Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { Refusal } from "@/lib/home/refusal";
import { setDisplayNameIn } from "@/lib/account/display-name";
import { notePriceChangeInStep } from "./price-changes";
import { newHostCurrencies } from "./price-currency";
import { HOSTING_REFUSALS } from "./hosting-refusals";
import { HOST_PROFILE_REFUSALS } from "./host-profile-refusals";

/**
 * A problem the person can fix. Its message is safe to show them.
 *
 * A refusal that can know its sentence (plans/171, part 3, piece 3a; part 2, rule 3): one made from an entry of a
 * words object in an area ending "-refusals" and the values of its blanks can be said in the reader's language by
 * whoever catches it (`refusalSaid`, `refuseWith`). One made from a finished text, as all still are until the piece
 * of its screen moves them, is shown as it is, in English: its message is that text, to the letter as before.
 */
export class ProfileError<T extends string = string> extends Refusal<T> {}

export const ABOUT_MAX = 300;
export const NAME_MIN = 2;
export const NAME_MAX = 50;

export type ProfileStatus = "pending" | "approved" | "declined" | "suspended";

export const NO_CONFIRMED_ACCOUNT = "This host has no Instagram, YouTube or TikTok account that was confirmed automatically, so the profile cannot be approved.";
export const LAST_CONFIRMED_ACCOUNT = ACCOUNTS_REFUSALS.lastConfirmed;
/** An account belongs to one person, host or customer (plans/129-customers-connect-accounts.md, rule 3). */
const TAKEN_BY_ANOTHER = ACCOUNTS_REFUSALS.takenByAnother;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * The person and their host profile, both locked until the surrounding step ends. Everything that
 * decides on a profile or takes a confirmed account away asks for these locks first, and only then
 * reads the accounts, so two of them at the same moment happen one after the other. The order is
 * always: the person, the profile, the social account (closing an account works in that order too).
 *
 * The person's row is locked also when there is no profile yet, so a profile made and approved in
 * the meantime cannot slip past. It is locked in the way that still lets other rows point at the
 * person (adding a social account does), which a full lock would make wait, and deadlock.
 */
export async function lockedProfile(tx: Tx, userId: string): Promise<{ closed: boolean; paused: boolean; profile: { status: string } | undefined }> {
  const [person] = await tx
    .select({ closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .for("no key update");
  const [profile] = await tx.select({ status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
  return { closed: Boolean(person?.closedAt), paused: Boolean(person?.pausedAt), profile };
}

/**
 * Whether a confirmed account counts for a page being live (the founder, 30 November 2026; plans/62-stand-in-hosts.md,
 * decision 25): only one that was confirmed automatically, with nobody at Connect looking: by signing in at TikTok,
 * at Meta or at Google. Since plans/106-sign-in-only.md that is the only way an account is confirmed. (Until then a
 * person on staff could confirm one by reading a code in its bio, and such an account did not count. A line from
 * those days is kept, with that person in `confirmedBy`, and still does not count.)
 */
export const countsForLive = (account: { confirmedAt: Date | null; confirmedBy: string | null }): boolean => account.confirmedAt !== null && account.confirmedBy === null;

/** How many of a host's accounts count for the page being live (see `countsForLive`). */
async function countingAccounts(tx: Tx, userId: string): Promise<number> {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, userId), isNotNull(schema.socialAccounts.confirmedAt), isNull(schema.socialAccounts.confirmedBy)));
  return row.n;
}

/** Refuses to leave an approved host without an account that counts. Call it with the profile's lock held, and only for an account that counts itself. */
async function keepOneConfirmed(tx: Tx, userId: string, profile: { status: string } | undefined): Promise<void> {
  if (profile?.status === "approved" && (await countingAccounts(tx, userId)) <= 1) throw new ProfileError(LAST_CONFIRMED_ACCOUNT);
}

/** True when the database refused a row because a unique value is already taken. */
function isTaken(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/** Said to a host who typed "@" into her display name. */
export const NAME_NO_AT = HOST_PROFILE_REFUSALS.nameNoAt;

function cleanText(typed: string): string {
  // No control, invisible or line-breaking characters; single spaces.
  return typed.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim();
}

/**
 * A host's display name, tidied and checked: the one rule for it wherever it is typed (step 2, and "Display name" on
 * her Account page: plans/204-one-display-name.md). Throws a `ProfileError` with the sentence to say.
 */
export function checkedHostName(typed: string): string {
  const displayName = cleanText(typed);
  if (displayName.length < NAME_MIN || displayName.length > NAME_MAX) {
    throw new ProfileError(HOST_PROFILE_REFUSALS.nameLength, { min: NAME_MIN, max: NAME_MAX });
  }
  // Her name is the big line wherever she is shown, with her confirmed account under it ("YouTube @mayacooks"). A name
  // typed as "@mayacooks" would read like an account that nobody confirmed (15 December 2026).
  // (Read in its plain form too: a wide "＠" from a phone keyboard, or a small "﹫", looks the same.)
  if (displayName.normalize("NFKC").includes("@")) throw new ProfileError(NAME_NO_AT);
  return displayName;
}

/** Her display name and her text, tidied and checked. */
function checkedWords(input: { displayName: string; about: string }) {
  const displayName = checkedHostName(input.displayName);
  return { displayName, ...checkedAbout(input) };
}

/** Her text, tidied and checked. */
function checkedAbout(input: { about: string }) {
  const about = cleanText(input.about);
  if (about.length > ABOUT_MAX) throw new ProfileError(HOST_PROFILE_REFUSALS.aboutLength, { max: ABOUT_MAX });
  return { about };
}

/** `topPricePer15Cents` is the highest price this host may set: everyone's, or her own from the founder (plans/48). */
function checkedDetails(input: { displayName: string; about: string; pricePer15Cents: number }, topPricePer15Cents: number, currency: PriceCurrency) {
  const written = checkedWords(input);
  return { ...written, ...checkedPrice(input, topPricePer15Cents, currency) };
}

function checkedPrice(input: { pricePer15Cents: number }, topPricePer15Cents: number, currency: PriceCurrency) {
  const problem = hostPriceProblem(input.pricePer15Cents, topPricePer15Cents, currency);
  if (problem) throw new ProfileError(problem.sentence, problem.values);
  return { pricePer15Cents: input.pricePer15Cents };
}

/**
 * The same for a form that asks no name ("My host profile", plans/204): her text and her price. The name she has
 * is left as it is and is not looked at: one from before a rule (an "@" in it, allowed until 15 December 2026)
 * must not stop her saving her text or her price on a form that has no field to put it right.
 */
function checkedDetailsNoName(input: { about: string; pricePer15Cents: number }, topPricePer15Cents: number, currency: PriceCurrency) {
  return { ...checkedAbout(input), ...checkedPrice(input, topPricePer15Cents, currency) };
}

/** The languages a host ticked, as they are saved (languages.ts): one to five, all from the list. Never guessed, never trimmed. */
function checkedLanguages(sent: readonly string[]): string[] {
  const chosen = chosenLanguages(sent);
  if ("problem" in chosen) throw new ProfileError(chosen.problem.sentence, chosen.problem.values);
  return chosen.codes;
}

/** Whether nobody holds this handle. Two handles with the same key count as one (handles.ts). */
async function handleFree(handle: string): Promise<boolean> {
  const [held] = await db.select({ id: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.handleKey, handleKey(handle)));
  return !held;
}

/**
 * The address the first screen of `/start` shows in its field (plans/181-steps-on-their-own-pages.md): made from
 * her display name, and free at this moment ("maya_lopez", or "maya_lopez2" when that is taken). Null when her name
 * gives none; the field is empty then. Nothing is kept for her: whether it is still free is checked again when
 * she goes on, and when her profile is made.
 */
export async function freeHandleFor(displayName: string): Promise<string | null> {
  for (let count = 1; count <= 9; count += 1) {
    const handle = suggestedHandle(displayName, count);
    if (handle === null) return null;
    if (await handleFree(handle)) return handle;
  }
  return null;
}

/**
 * What is wrong with her name, her text or her languages, or null: the fields of "Set up my profile" that a host
 * who came back to it can still change (her page's address is fixed by then). The same checks that saving runs.
 */
export function wordsProblem(input: { displayName: string; about: string; languages: readonly string[] }): ProfileError | null {
  try {
    checkedWords(input);
    checkedLanguages(input.languages);
    return null;
  } catch (error) {
    if (error instanceof ProfileError) return error;
    throw error;
  }
}

/**
 * What is wrong with the first of the two parts of the form she applies with (her name, her page's address, her
 * text, her languages), or null: asked when she presses "Continue" there, so that an address someone else has is
 * said on that screen and not one screen later (plans/181, "Is it taken?"). It writes nothing; the same checks are
 * made again where her profile is made.
 */
export async function firstPartProblem(input: { handle: string; displayName: string; about: string; languages: readonly string[] }): Promise<ProfileError | null> {
  const words = wordsProblem(input);
  if (words) return words;
  const handle = tidyHandle(input.handle);
  const problem = handleProblem(handle);
  if (problem) return new ProfileError(problem.sentence, problem.values);
  return (await handleFree(handle)) ? null : new ProfileError(HOST_PROFILE_REFUSALS.handleTaken);
}

/**
 * "Free" or "Taken" beside the field "My page's address", while she types (the founder, 27 December 2026): whether
 * the address in the field can still be had. "taken": someone has it, or it is one nobody may take. Null for what
 * is no address at all (too short, other letters): nothing is said beside the field then, and "Continue" says
 * what is wrong with it. It writes nothing; the address is checked again at "Continue" and where her profile is made.
 */
export type HandleStand = "free" | "taken";
export async function handleStand(typed: string): Promise<HandleStand | null> {
  // Exactly as typed, as the forms themselves ask: "@mia" or " mia " is refused by "Continue", so no word for it
  // (Astra's check). The same test says no to a text of any length before it is looked at further.
  if (typeof typed !== "string" || typed.length > HANDLE_MAX || !new RegExp(`^[A-Za-z0-9_]{${HANDLE_MIN},}$`).test(typed)) return null;
  const handle = tidyHandle(typed);
  const problem = handleProblem(handle);
  if (problem) return problem.sentence === HOST_PROFILE_REFUSALS.handleTaken ? "taken" : null;
  return (await handleFree(handle)) ? "free" : "taken";
}

/** How a host offers calls, by her own statement (plans/46, decision 10). */
export const SELLER_KINDS = ["business", "private"] as const;
export type SellerKind = (typeof SELLER_KINDS)[number];
export const SELLER_KIND_WORDS: Record<SellerKind, string> = { business: "as a business", private: "as a private person, not as a business" };

function checkedSellerKind(sent: unknown): SellerKind {
  if (sent !== "business" && sent !== "private") throw new ProfileError(HOSTING_REFUSALS.sellerKind);
  return sent;
}

/** What a host's page says about that, or null for a host who has not said. */
export function sellerKindOf(profile: { sellerKind: string | null }): SellerKind | null {
  return profile.sellerKind === "business" || profile.sellerKind === "private" ? profile.sellerKind : null;
}

/** Reads the person with their line locked and refuses a closed or paused account. For steps that write for a host. */
export async function openPersonIn(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: string, options: { alsoPaused?: boolean } = {}): Promise<void> {
  const [person] = await tx.select({ closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
  if (!person || person.closedAt || (person.pausedAt && !options.alsoPaused)) throw new ProfileError(HOSTING_REFUSALS.accountCannot);
}

/**
 * What the pages where a call with a host is asked for say about how she offers calls: her own statement, which
 * Connect does not check. So both sentences begin "{name} says": Connect cannot know which is true and claims neither
 * (the founder, 13 December 2026). The law asks for no more than her statement, but it does ask which of the two she
 * stated, so one sentence for every host would not do (Directive 2011/83/EU, Article 6a(1)(b): "on the basis of the
 * declaration of that third party"). Null for a host who has not said; then the pages say nothing.
 * Asked by the host's id, so it is the same for her public page and for a hidden page a member can reach.
 */
export async function sellerLine(
  hostId: string,
  /** Her name, or, for a host with no name to show, a function that gives her stand-in in the language of the sentence it goes into (`NameIn`, src/lib/home/person-words.ts). */
  displayName: NameIn,
  /** The request box's words in the reader's language (plans/171, piece 2g). Without them the line is English: for the screens that are not moved yet. */
  said: { book: Pick<typeof BOOKING_WORDS, "sellerBusiness" | "sellerPrivate">; language: string } = { book: BOOKING_WORDS, language: "en" },
): Promise<string | null> {
  const [row] = await db.select({ sellerKind: schema.hostProfiles.sellerKind }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  const kind = row ? sellerKindOf(row) : null;
  if (!kind) return null;
  const language = said.language as Language;
  return kind === "business"
    ? say(said.book.sellerBusiness, { host: nameIn(displayName, said.book.sellerBusiness, BOOKING_WORDS.sellerBusiness, language) }, language)
    : say(said.book.sellerPrivate, { host: nameIn(displayName, said.book.sellerPrivate, BOOKING_WORDS.sellerPrivate, language), app: APP_NAME }, language);
}

/**
 * A person applies to host. No person approves the profile: it goes live by itself once one social media account
 * is confirmed (`approveIfReadyIn`, asked here too). The identity check comes before her first call, not before
 * her page (plans/82-id-check-before-the-first-call.md).
 *
 * They accept the Host Agreement by a tick on the form: `agreements` names the version the form
 * showed, and the acceptance is written in the same database step as the profile, or neither is
 * (plans/46, part 1). They also say whether they host as a business or as a private person.
 *
 * `country` is where they say they are based: it must be given, and be one of the countries a
 * host can be paid in (countries.ts). The form may show a guess first (country-guess.ts); what is saved is
 * only what the host sent. Their payout account at Stripe is opened for it
 * (plans/27-hosts-abroad.md), so it is changed only by the step in country-change.ts
 * (plans/83-a-host-changes-her-country.md).
 *
 * `languages` are the ones they can hold a call in (plans/34-host-languages.md).
 */
export async function createHostProfile(
  userId: string,
  input: { handle: string; displayName: string; about: string; pricePer15Cents: number; /** The money the form showed for her price (plans/182): the money of the country she picked, which the form names by itself. Not given (a form from before): US dollars. */ priceCurrency?: string; country: string; languages: readonly string[]; sellerKind: string; /** The Host Agreement as the form showed it. Null only from a phone app whose box was not ticked: the website has no box, its button is the yes (plans/181, part 2). */ agreements: Shown | null },
  /** More to write in the same database step, after her profile is there: her call lengths from "My price" (plans/198), so that both are saved or neither. */
  alsoInStep?: (tx: Tx) => Promise<void>,
): Promise<{ live: boolean }> {
  // The money of her price: the one the form showed for the country she picked (plans/182, part 4). She is never
  // asked: the form names it by itself. What she typed is only ever read in the money she saw.
  const priceCurrency = input.priceCurrency ?? "usd";
  if (!isPriceCurrency(priceCurrency)) throw new ProfileError(HOST_PROFILE_REFUSALS.priceCurrency);
  // Someone who applies has no top price of her own: the founder can only give one to a host there already is.
  const details = { ...checkedDetails(input, priceLimitsOf(priceCurrency).maxPricePer15Cents, priceCurrency), priceCurrency, languages: checkedLanguages(input.languages) };
  if (!input.agreements) throw new ProfileError(HOSTING_REFUSALS.tickFirst);
  const sellerKind = checkedSellerKind(input.sellerKind);
  const agreements = input.agreements;
  const handle = tidyHandle(input.handle);
  const problem = handleProblem(handle);
  if (problem) throw new ProfileError(problem.sentence, problem.values);
  const country = input.country;
  if (!isHostCountry(country, await sixCountriesOpen())) throw new ProfileError(HOSTING_REFUSALS.country);
  // Someone who started payout setup before applying has a payout account in the United States (only that could be
  // opened without a profile). It cannot serve a host in another country.
  const [started] = await db.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId));
  if (started?.accountId && country !== HOME_COUNTRY) {
    throw new ProfileError(HOSTING_REFUSALS.payoutsElsewhere);
  }
  try {
    return await db.transaction(async (tx) => {
      // The person first, locked (the order of locks everywhere): an account closed or paused a moment ago applies for nothing.
      await openPersonIn(tx, userId);
      // The clock is read with the lock held: a request that waited across the midnight a new Host Agreement takes
      // effect is judged by the moment it writes, and is not written to about a version that is already in force.
      const now = new Date();
      // Another money than US dollars only where it is the money of the country that is saved (checked above: one
      // of the list) and the founder has it open at this moment. Asked inside this step, so a switch closed a
      // moment ago holds. (US dollars are taken from a form that names no money: one from before, which showed
      // her a price in US dollars.)
      // A form that names US dollars is held to the same (plans/189): it is taken only where the country gives no
      // money of its own at this moment, so nobody sets a US-dollar price in a country whose form shows euros.
      const given = (await newHostCurrencies([{ code: country }], tx))[country] ?? "usd";
      if (priceCurrency !== "usd" && given !== priceCurrency) throw new ProfileError(HOST_PROFILE_REFUSALS.priceCurrency);
      // (Said as the sign-up form says it: she is asked to type her price again, under the money of her country.)
      if (input.priceCurrency !== undefined && given !== priceCurrency) throw new ProfileError(HOST_PROFILE_REFUSALS.priceCurrencyOfCountry);
      await acceptHostAgreementIn(tx, { userId, shown: agreements, occasion: "host_application", now });
      await tx.insert(schema.hostProfiles).values({ userId, handle, handleKey: handleKey(handle), ...details, country, sellerKind, usConfirmedAt: now });
      // The display name she gave in step 2 is her one name from here on, as a customer too; the name she signed up
      // with is kept (plans/204-one-display-name.md).
      await setDisplayNameIn(tx, userId, details.displayName, now);
      // From now on the date of her last sign of life is kept (plans/79-silent-host-is-sent-her-earnings.md): it starts today.
      await noteHostActive(userId, now, tx);
      await alsoInStep?.(tx);
      // Someone who connected an account as a customer has what a page needs already: it goes live in this step
      // (plans/129-customers-connect-accounts.md, rule 6).
      return { live: await approveIfReadyIn(tx, userId) };
    });
  } catch (error) {
    // (An agreement is refused for one reason only: the form showed another version than the one in effect. Its
    // sentence stands in the area "agreement-refusals", where the identity check reads it too.)
    if (error instanceof AgreementError) throw new ProfileError(STALE_AGREEMENTS);
    if (!isTaken(error)) throw error;
    const [mine] = await db.select({ id: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
    // Taken, blocked and look-alike handles all get the same answer.
    throw new ProfileError(mine ? HOSTING_REFUSALS.alreadyHost : HOST_PROFILE_REFUSALS.handleTaken);
  }
}

/**
 * The host edits their profile. The handle cannot be changed here. The languages are replaced by
 * what was ticked this time.
 *
 * An edit never changes where the page stands (plans/62-stand-in-hosts.md, decision 26). A rename no longer
 * sends an approved page back to waiting: the confirmed account is the heading a customer reads, and the typed
 * name sits below it. A declined or suspended page stays so until staff change it; otherwise an edit would make
 * it live again by itself.
 */
export async function updateHostProfile(
  userId: string,
  input: { /** Her display name, only from a form that asks it (step 2 for a host who comes back to it). Left out by "My host profile", which has no name field since plans/204: her name then stays as it is, whatever an older form or copy of the app sent. */ displayName?: string; about: string; pricePer15Cents: number; /** The money the form showed for her price (plans/182): it is never changed here, and a form that shows another one than her price is in is refused. */ priceCurrency?: string; languages: readonly string[]; /** Business or private, when the form asks it. Left as it is when not given. */ sellerKind?: string },
  /** More to write in the same database step, after her profile is changed: her call lengths from "My price" (plans/198). */
  alsoInStep?: (tx: Tx) => Promise<void>,
): Promise<void> {
  await db.transaction(async (tx) => {
    // The host's calendar lock first: a membership month is written down under the same lock while it
    // reads this price, so a month can never start at a price above the regular one.
    await lockCalendar(tx, userId);
    // Her account's line before her profile's, the order `setTopPrice` uses: a change of her price is kept for her
    // graph (plans/161, part 5), and never for an account that is closed, which deletes that history in its own step.
    const [person] = await tx.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, userId)).for("no key update");
    // A save that was on its way while her account was closed changes nothing: otherwise she would find another
    // price when the account is opened again, with no record of the change.
    if (!person || person.closedAt) throw new ProfileError(HOSTING_REFUSALS.accountCannot);
    const [profile] = await tx.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    if (!profile) throw new ProfileError(HOSTING_REFUSALS.noProfile);
    // Checked with the profile's lock held, against this host's own top price as it is at this moment (plans/48):
    // the founder's change of it takes the same two locks.
    // The money of her price (plans/182, part 4) stays as it is: she is never asked for one (the founder, 28
    // December 2026). A form that showed her another money than her price is in is refused, so a number is never
    // read in a money she did not see. Read with her profile's line held, like her price.
    const currency = asPriceCurrency(profile.priceCurrency);
    if (input.priceCurrency !== undefined && input.priceCurrency !== currency) throw new ProfileError(HOST_PROFILE_REFUSALS.priceCurrency);
    // (Her name only from a form that asks it: plans/204.)
    const named = input.displayName === undefined ? null : checkedDetails({ ...input, displayName: input.displayName }, topPriceOf(profile, currency), currency);
    const details = { ...(named ?? checkedDetailsNoName(input, topPriceOf(profile, currency), currency)), languages: checkedLanguages(input.languages), ...(input.sellerKind === undefined ? {} : { sellerKind: checkedSellerKind(input.sellerKind) }) };
    // (Only her members' months in the money of this price hold it up: plans/182, part 11.)
    const floor = await memberPriceFloor(tx, userId, currency);
    if (floor > 0 && details.pricePer15Cents < floor) {
      throw new ProfileError(HOST_PROFILE_REFUSALS.priceUnderMembers, { amount: moneyText(hourOf(floor), currency) });
    }
    const now = new Date();
    await tx.update(schema.hostProfiles).set({ ...details, updatedAt: now }).where(eq(schema.hostProfiles.userId, userId));
    // Her one name (plans/204-one-display-name.md): a name typed here is her account's name too, in the same step.
    if (named) await setDisplayNameIn(tx, userId, named.displayName, now);
    // (Before her price change is noted: the note keeps the call length a customer sees first, which must be the
    // one she saves with this very form. CodeRabbit's read of plans/198.)
    await alsoInStep?.(tx);
    await notePriceChangeInStep(tx, { hostId: userId, wasPer15Cents: profile.pricePer15Cents, nowPer15Cents: details.pricePer15Cents, at: now, currency });
  });
}

/**
 * The founder gives one host a top price of her own, changes it, or takes it away (plans/48).
 * `topPricePer15Cents` is the new one in cents, or null for "back to everyone's $1,000". Only the
 * founder's page calls this; nothing a host can send reaches it.
 *
 * When the host's price is above the new top price, the price comes down to it in the same step
 * (the founder's decision of 20 November 2026) and the host is told by email. Requests and calls
 * already made keep the price they were made at: that is fixed on each of them. One thing stops
 * a lowering: a regular price is never below what a member pays, so the top price cannot go
 * below the host's member price while that is offered or a month at it is open.
 *
 * The change, the note in the founder's record and the email are one database step, or none of
 * them happens. The locks: the host's calendar lock (the one a host's own save takes first), then
 * the person, then the profile.
 */
export async function setTopPrice(input: { userId: string; topPricePer15Cents: number | null; by: string }): Promise<{ displayName: string; topPricePer15Cents: number; /** The money of her price, which her top price is in (plans/182). */ currency: PriceCurrency; priceLoweredFrom: number | null; /** Whether the email about a lowered price was written. */ told: boolean }> {
  return db.transaction(async (tx) => {
    await lockCalendar(tx, input.userId);
    // The person's line before the profile, as everywhere (see lockedProfile): the note in the founder's record
    // points at the person, and writing it with only the profile held could wait for ever on a step that holds the
    // person and waits for the profile (a host answering the Host Agreement box).
    const [person] = await tx.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId)).for("no key update");
    const [profile] = await tx.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, input.userId)).for("update");
    if (!person || !profile) throw new ProfileError("That host was not found. Nothing was changed.");
    // Her top price is an amount in the money of her price (plans/182): judged by that money's limits, and said in it.
    const currency = asPriceCurrency(profile.priceCurrency);
    // (Every amount the founder reads here is per hour, as the host types and reads her price: plans/194, part 2.)
    const dollars = (per15Cents: number) => moneyText(hourOf(per15Cents), currency);
    if (input.topPricePer15Cents !== null) {
      const problem = topPriceProblem(input.topPricePer15Cents, currency);
      if (problem) throw new ProfileError(problem);
    }
    const top = input.topPricePer15Cents ?? priceLimitsOf(currency).maxPricePer15Cents;
    const was = topPriceOf(profile, currency);
    if (was === top) throw new ProfileError(`${profile.displayName}'s top price is already ${dollars(top)} per hour. Nothing was changed.`);
    const lowered = profile.pricePer15Cents > top;
    if (lowered) {
      const floor = await memberPriceFloor(tx, input.userId, currency);
      if (floor > top) {
        throw new ProfileError(
          `${profile.displayName} has a member price of ${dollars(floor)} per hour (offered now, or in a member's month that is still open), and a regular price can never be below a member price. Nothing was changed. You can lower the top price to ${dollars(floor)} now; it can go lower once the host has lowered the member price and the months at the old price have ended.`,
        );
      }
    }
    const now = new Date();
    await tx
      .update(schema.hostProfiles)
      .set({ topPricePer15Cents: input.topPricePer15Cents, ...(lowered ? { pricePer15Cents: top } : {}), updatedAt: now })
      .where(eq(schema.hostProfiles.userId, input.userId));
    // Her price came down with it: kept for her graph, as her own change is (plans/161, part 5). Not for a closed account.
    if (lowered && !person.closedAt) await notePriceChangeInStep(tx, { hostId: input.userId, wasPer15Cents: profile.pricePer15Cents, nowPer15Cents: top, at: now, currency });
    await recordAdminAction(
      {
        adminId: input.by,
        action: input.topPricePer15Cents === null ? "top price removed" : "top price set",
        targetUserId: input.userId,
        detail: `Top price per hour: from ${dollars(was)} to ${dollars(top)}.${lowered ? ` The host's price came down from ${dollars(profile.pricePer15Cents)} to ${dollars(top)}.` : ""}`,
      },
      tx,
    );
    // A closed account is not written to; the founder is told that no email went out.
    const told = lowered && !person.closedAt ? await queueTopPriceEmail(tx, { userId: input.userId, topPricePer15Cents: top, priceWas: profile.pricePer15Cents, currency }) : false;
    return { displayName: profile.displayName, topPricePer15Cents: top, currency, priceLoweredFrom: lowered ? profile.pricePer15Cents : null, told };
  });
}

/**
 * A host from before the Host Agreement existed, or one asked to accept a new version, answers the box at
 * the top of her Hosting page (plans/46, decision 8): the tick, and business or private. The same tick accepts
 * a new Identity Check Notice, for a host who passed the check under an earlier one.
 *
 * A paused host may answer it too (a closed account may not): the app pauses a host at the second report that
 * someone else took her call, and staff may only look at her ID picture at Stripe once she has accepted the notice
 * (plans/62-stand-in-hosts.md, decisions 5 and 19). Accepting changes nothing about the pause.
 */
export async function answerHostBox(userId: string, input: { sellerKind: string; agreements: Shown | null }): Promise<void> {
  if (!input.agreements) throw new ProfileError(HOSTING_REFUSALS.tickFirst);
  const sellerKind = checkedSellerKind(input.sellerKind);
  const agreements = input.agreements;
  try {
    await db.transaction(async (tx) => {
      await openPersonIn(tx, userId, { alsoPaused: true });
      const [profile] = await tx.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
      if (!profile) throw new ProfileError(HOSTING_REFUSALS.noProfile);
      // The clock is read with both locks held, as applying does it: an answer that waited across the midnight a new
      // Host Agreement takes effect is judged by the moment it writes, and never records the version of the day before.
      const now = new Date();
      await acceptHostAgreementIn(tx, { userId, shown: agreements, occasion: "host_new_version", now });
      // A host who passed the identity check under an earlier notice accepts the one in effect with the same tick (plans/62-stand-in-hosts.md, decision 19).
      await acceptOwedIdentityNoticeIn(tx, { userId, shown: agreements, now });
      await tx.update(schema.hostProfiles).set({ sellerKind, updatedAt: now }).where(eq(schema.hostProfiles.userId, userId));
    });
  } catch (error) {
    if (error instanceof AgreementError) throw new ProfileError(STALE_AGREEMENTS);
    throw error;
  }
}

/** The three ways a host's page can stand, by her own choice (plans/188-unlisted-page.md). */
export const PAGE_VISIBILITIES = ["public", "unlisted", "hidden"] as const;
export type PageVisibility = (typeof PAGE_VISIBILITIES)[number];
export const isPageVisibility = (value: unknown): value is PageVisibility => typeof value === "string" && (PAGE_VISIBILITIES as readonly string[]).includes(value);

/** Which of the three a profile stands at. */
export const pageVisibilityOf = (profile: { hidden: boolean; unlisted: boolean }): PageVisibility => (profile.hidden ? "hidden" : profile.unlisted ? "unlisted" : "public");

/**
 * The host's own choice. "Public": anyone finds her. "Unlisted": her page opens for anyone who has its address
 * (they can book and follow her), but she is in no search, no suggestion and no list for search engines.
 * "Hidden": nobody finds the profile and its address says "not found", except to her members and the people she
 * invited. Calls already booked still happen, whichever she chooses.
 */
export async function setPageVisibility(userId: string, to: PageVisibility): Promise<void> {
  await db.update(schema.hostProfiles).set({ hidden: to === "hidden", unlisted: to === "unlisted", updatedAt: new Date() }).where(eq(schema.hostProfiles.userId, userId));
}

/** The switch as an installed copy of the phone apps from before "Unlisted" sends it: hidden, or public. */
export async function setProfileHidden(userId: string, hidden: boolean): Promise<void> {
  await setPageVisibility(userId, hidden ? "hidden" : "public");
}

/**
 * A page goes live by itself (plans/62-stand-in-hosts.md, decision 24): a "pending" page whose owner has at least
 * one confirmed account (`countsForLive`: Instagram, YouTube or TikTok, by sign-in), and whose account is neither paused nor closed, becomes "approved", and the host gets
 * the email that exists. No person looks, and no name is compared with anything.
 *
 * The identity check is no longer asked for here (plans/82-id-check-before-the-first-call.md, the founder's
 * decision of 4 December 2026): a page may be live before it. What needs a passed check is every step that fixes
 * a call or takes money for her: accepting a request, "available now", a membership, a kept or proposed time.
 *
 * Asked right after each step that can make it true, inside that step's own database step, so the two are there
 * together or not at all: an account is confirmed by sign-in, an adult identity
 * result is saved, a profile is made, staff lift a pause. It takes the person's and the
 * profile's locks itself, in the order everything here uses. A declined or suspended page is never touched:
 * only staff bring those back. True when this call made the page live.
 */
export async function approveIfReadyIn(tx: Tx, userId: string): Promise<boolean> {
  const { closed, paused, profile } = await lockedProfile(tx, userId);
  if (profile?.status !== "pending" || closed || paused) return false;
  if ((await countingAccounts(tx, userId)) === 0) return false;
  // A page may be live before the identity check, but never after a check that gave an age under 18: such a
  // result pauses the account and takes the page down, and lifting that pause does not bring the page back.
  // (Unless she has passed since: a wrong result that was put right with a new check.)
  if ((await identityState(userId, tx)).underage) return false;
  const at = new Date();
  // Nobody decided: `decidedBy` stays empty, which is how a page that went live by itself is told from one staff approved.
  await tx.update(schema.hostProfiles).set({ status: "approved", decidedBy: null, decidedAt: at, decidedReason: null, updatedAt: at }).where(eq(schema.hostProfiles.userId, userId));
  await queueProfileDecisionEmail(tx, { userId, decision: "approved" });
  // Members whose renewal was paused while her page was not approved (membership/close.ts) were told "we write to you
  // when she takes calls again": this is that letter. Not while she is paused for missed calls: lifting that pause writes it.
  const [page] = await tx.select({ callsPausedAt: schema.hostProfiles.callsPausedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  if (!page?.callsPausedAt) {
    const waiting = await tx.select().from(schema.memberships).where(and(eq(schema.memberships.hostId, userId), eq(schema.memberships.status, "paused"), eq(schema.memberships.pausedReason, HOST_CALLS_PAUSE)));
    for (const membership of waiting) await queueHostTakesCallsAgainEmail(tx, membership, at);
  }
  return true;
}

/**
 * Staff approve, decline or suspend a profile, for the rare case: a page goes live by itself (`approveIfReadyIn`),
 * and staff's "Approve" brings back one that was suspended or declined. An approval names
 * what the founder was looking at: if the host changed the name or the text
 * in the meantime, nothing is approved.
 */
export async function decideProfile(input: {
  userId: string;
  decision: Exclude<ProfileStatus, "pending">;
  by: string;
  seen?: { displayName: string; about: string; identityCheckId?: string };
  /**
   * Why, for "declined" and "suspended": the rule, and the facts in a sentence (plans/46, decision 11). The host
   * is told it by email, in the same database step, and her Hosting page shows it.
   */
  reason?: { ruleKey: string; note: string };
}): Promise<void> {
  if (!["approved", "declined", "suspended"].includes(input.decision)) throw new ProfileError("Unknown decision.");
  if (input.decision === "approved" && !input.seen) throw new ProfileError("Open the profile again before approving it.");
  if (input.decision === "approved") {
    const identity = await identityState(input.userId);
    if (!identity.passed) throw new ProfileError("This host has not passed the identity check yet, so the profile cannot be approved.");
    // What the page showed, when the page says so: also "no passed check" (an empty value). A page opened before
    // anyone had passed cannot approve on a result staff never saw (plans/62-stand-in-hosts.md, decision 22).
    if (input.seen?.identityCheckId !== undefined && identity.checkId !== input.seen.identityCheckId) {
      throw new ProfileError("The identity result changed while you were looking at it. Check it again.");
    }
  }
  let reason: string | null = null;
  if (input.decision !== "approved") {
    const rule = RULES.find((r) => r.key === input.reason?.ruleKey);
    const note = (input.reason?.note ?? "").trim();
    if (!rule || !note) throw new ProfileError("Choose the rule, and say in a sentence what happened. The host is told this reason.");
    if (note.length > 500) throw new ProfileError("Please keep the reason under 500 characters.");
    reason = `${rule.title}. ${note}`;
  }
  const stillAsSeen =
    input.decision === "approved"
      ? and(eq(schema.hostProfiles.displayName, input.seen!.displayName), eq(schema.hostProfiles.about, input.seen!.about))
      : undefined;
  const decidedAt = new Date();
  let endedMemberships: string[] = [];
  let givenUpPayments: string[] = [];
  // The decision and the email that tells the host about it are saved together, or not at all.
  await db.transaction(async (tx) => {
    // Read under a lock, so two presses of the same button are two steps, one after the other.
    const { closed, paused, profile: before } = await lockedProfile(tx, input.userId);
    // Closing an account suspends its profile. With the person locked first, an approval and a
    // closure at the same moment happen one after the other, and the closure always wins.
    if (input.decision === "approved" && closed) throw new ProfileError("This account is closed. Open it again before approving its profile.");
    if (!before) throw new ProfileError("Profile not found.");
    // Nor is a page brought back while its owner's account is paused, as a page never goes live by itself then
    // (plans/62-stand-in-hosts.md, decision 24). The pause is lifted first. (The same answer given again changes nothing.)
    if (input.decision === "approved" && paused && before.status !== "approved") throw new ProfileError("This account is paused. Lift the pause before approving its profile.");
    if (input.decision === "approved" && (await countingAccounts(tx, input.userId)) === 0) throw new ProfileError(NO_CONFIRMED_ACCOUNT);
    // The same decision given again changes nothing: the reason the host was told, and its moment, stay as they are.
    const again = before.status === input.decision;
    const changed = await tx
      .update(schema.hostProfiles)
      .set(again ? { updatedAt: decidedAt } : { status: input.decision, decidedBy: input.by, decidedAt, decidedReason: reason, updatedAt: decidedAt })
      .where(and(eq(schema.hostProfiles.userId, input.userId), stillAsSeen))
      .returning({ userId: schema.hostProfiles.userId });
    if (changed.length === 0) {
      throw new ProfileError(
        input.decision === "approved" ? "That profile was changed while you were looking at it. Check it again." : "Profile not found.",
      );
    }
    // The host is told when the answer changes, not when the same answer is given again.
    if (!again) await queueProfileDecisionEmail(tx, { userId: input.userId, decision: input.decision, reason });
    // A suspended host's memberships end at once and for good, in this same step. (Her own memberships with other hosts go on.)
    if (input.decision === "suspended") endedMemberships = await endMembershipsOf(tx, input.userId, { by: "connect", reason: "the host can no longer be booked", asHostOnly: true }, decidedAt);
    // So do the contributions to her project. (What she contributes to other hosts goes on.) Loaded here, not at
    // the top: that code talks to Stripe, and this file stays free of that.
    if (input.decision === "suspended") givenUpPayments = await (await import("@/lib/contributions/ending")).endContributionsOf(tx, input.userId, "suspended", decidedAt, { asHostOnly: true });
  });
  await cleanUpEndedMemberships(endedMemberships, decidedAt);
  if (givenUpPayments.length > 0) await (await import("@/lib/contributions/ending")).letGoAll(givenUpPayments, decidedAt);
}

/**
 * The order of a host's confirmed accounts everywhere a customer reads them: the first one is the heading. The
 * accounts the page stands on come first (`countsForLive`: all of them, since plans/106-sign-in-only.md). Among those, the one she picked comes first ("Use as my
 * heading", `chooseHeading`), then the one proven first. `headingChoice` in heading.ts says the same in plain code.
 */
export const FIRST_PROVEN = [asc(sql`${schema.socialAccounts.confirmedBy} is not null`), desc(schema.socialAccounts.isHeading), asc(schema.socialAccounts.confirmedAt), asc(schema.socialAccounts.id)] as const;

/**
 * The accounts other people are shown (plans/136-host-intro-video.md, rule 12): every confirmed account, except
 * a YouTube channel whose public list held no video at the last look. Such a name is left out before the heading
 * is chosen, in the search and on the cards. It still counts for her page being live (`countsForLive`).
 * For a question written by hand, with the accounts named `s`: `shownToOthersAs`.
 */
export const SHOWN_TO_OTHERS = sql`(${schema.socialAccounts.network} <> 'youtube' or ${schema.socialAccounts.hasPublicVideo} is not false)`;
export const shownToOthersAs = (alias: string) => sql.raw(`(${alias}.network <> 'youtube' or ${alias}.has_public_video is not false)`);
/** The same rule for an account already read: used on her own Hosting page, where every account is listed. */
export const isShownToOthers = (account: { network: string; hasPublicVideo: boolean | null }): boolean => account.network !== "youtube" || account.hasPublicVideo !== false;

export type PublicProfile = {
  /** Used by the server to look up open times. Never put in a page. */
  userId: string;
  handle: string;
  displayName: string;
  about: string;
  pricePer15Cents: number;
  /** The money of her price (plans/182-a-hosts-own-currency.md). */
  priceCurrency: string;
  /** Her call lengths as her calendar stores them ("15,30,60"), for the price line of her link's preview (plans/194, part 1); null before she has saved a calendar. */
  lengths: string | null;
  freeCancelMinutes: number;
  /** The codes of the languages the host can hold a call in (languages.ts). Empty for a host who has not chosen yet. */
  languages: string[];
  /** Her own choice "Unlisted" (plans/188-unlisted-page.md): her page says so to search engines. Never shown to a person. */
  unlisted: boolean;
  /** Her confirmed accounts, in the order of `FIRST_PROVEN`: the one at the front is the page's heading. */
  /** `lasting`: the account's address that cannot change hands, where we hold one (`lastingAddress` in social.ts). For the facts for machines and for the link under her name on the website (plans/165, rules 11 and 14); the phone apps are handed `url`. */
  socials: Array<{ network: Network; label: string; name: string; url: string; lasting: string | null }>;
};

/**
 * What anyone may see of a host, or null. Null for a handle that does not
 * exist and for a profile that is waiting, declined, hidden or suspended, or
 * whose account is closed: from outside they all look the same.
 */
export async function publicProfile(typedHandle: string): Promise<PublicProfile | null> {
  const handle = tidyHandle(typedHandle);
  if (handleShapeProblem(handle)) return null;
  // Only the columns that are public are ever read here.
  const [row] = await db
    .select({
      userId: schema.hostProfiles.userId,
      handle: schema.hostProfiles.handle,
      displayName: schema.hostProfiles.displayName,
      about: schema.hostProfiles.about,
      pricePer15Cents: schema.hostProfiles.pricePer15Cents,
      priceCurrency: schema.hostProfiles.priceCurrency,
      languages: schema.hostProfiles.languages,
      unlisted: schema.hostProfiles.unlisted,
      freeCancelMinutes: schema.hostSettings.freeCancelMinutes,
      lengths: schema.hostCalendars.lengths,
    })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId))
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId))
    .leftJoin(schema.hostCalendars, eq(schema.hostCalendars.userId, schema.hostProfiles.userId))
    .where(
      and(
        eq(schema.hostProfiles.handle, handle),
        eq(schema.hostProfiles.status, "approved"),
        eq(schema.hostProfiles.hidden, false),
        isNull(schema.user.closedAt),
      ),
    );
  if (!row) return null;
  const socials = await db
    .select({ network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey, url: schema.socialAccounts.url, providerAccountId: schema.socialAccounts.providerAccountId })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, row.userId), isNotNull(schema.socialAccounts.confirmedAt), SHOWN_TO_OTHERS))
    // The first one is the page's heading (plans/62-stand-in-hosts.md, decision 28): the one she picked, else the one proven first.
    .orderBy(...FIRST_PROVEN);
  return {
    userId: row.userId,
    handle: row.handle,
    displayName: row.displayName,
    about: row.about,
    pricePer15Cents: row.pricePer15Cents,
    priceCurrency: row.priceCurrency,
    lengths: row.lengths ?? null,
    freeCancelMinutes: row.freeCancelMinutes ?? 0,
    languages: row.languages,
    unlisted: row.unlisted,
    socials: socials
      .filter((s) => isNetwork(s.network))
      .map((s) => ({ network: s.network as Network, label: NETWORKS[s.network as Network].label, name: s.nameKey, url: s.url, lasting: lastingAddress(s.network, s.providerAccountId) })),
  };
}

// ---------------------------------------------------------------------------
// Social media names
// ---------------------------------------------------------------------------

/**
 * The host signed in at the network (TikTok), and the network told us which account that is. The
 * account is confirmed for this host at once: there is nothing for the founder to look at.
 * `accountId` is the network's own number for the account, `username` its name today.
 *
 * One write covers every case. Whatever the host's entry for this network was (none, the same account
 * under an older name, or a different account), it
 * becomes this account, confirmed. A confirmed entry is replaced by a confirmed entry in the same
 * step, so the host is never without a confirmed account in between; the rule about an approved
 * host's last confirmed account is therefore not applied here. If the name or the number is
 * confirmed for another host, the database refuses and nothing changes.
 */
export async function confirmSocialByLogin(input: { userId: string; network: "tiktok" | "youtube"; accountId: string; username: string; now?: Date }): Promise<{ nameKey: string }> {
  const now = input.now ?? new Date();
  // (A YouTube channel is kept only under a channel's lasting number: nothing else is ever held to be one.)
  const confirmed = input.network === "youtube" && !isAccountKey("youtube", input.accountId) ? null : confirmedEntry(input.network, input, now);
  if (!confirmed) throw new ProfileError(ACCOUNTS_REFUSALS.answerNotRead, { company: input.network === "youtube" ? "Google" : "TikTok" });
  try {
    await db.transaction(async (tx) => {
      const { host } = await activePerson(tx, input.userId);
      // Her new videos are shown as posts from this moment (plans/103-new-videos-as-posts.md): the channel's lasting
      // number is the one the network itself just gave. While the founder has not switched posts on for this
      // network, the source is kept switched off: she was told nothing. Before the account is written, so that the
      // source of this same channel under an older name is kept and not swept away with the old name.
      if (host && isPostNetwork(input.network)) {
        // One switch, one choice (plans/205-one-videos-slide.md): someone who linked this same channel before and
        // switched its videos off (as a customer, say, before hosting) keeps that: a source opened now is kept off.
        const [was] = await tx
          .select({ providerAccountId: schema.socialAccounts.providerAccountId, hostVideosFor: schema.socialAccounts.hostVideosFor })
          .from(schema.socialAccounts)
          .where(and(eq(schema.socialAccounts.userId, input.userId), eq(schema.socialAccounts.network, input.network)));
        const offBefore = Boolean(was) && was.providerAccountId === input.accountId && was.hostVideosFor !== input.accountId;
        const on = !offBefore && (await switches(tx)).postsNetworks.some((named) => named === input.network);
        const hers = await sourceOfSignedInStep(tx, { userId: input.userId, network: input.network, accountKey: input.accountId, nameKey: confirmed.nameKey, on }, now);
        // The channel's videos are shown for another host already (a channel that changed hands, proven there with a
        // code under its old name): nothing of this step is kept, also not the removal of her own older source.
        if (!hers) throw new ProfileError(TAKEN_BY_ANOTHER);
      } else if (isPostNetwork(input.network)) {
        // Someone with no host profile: the account is used for the photo and nothing else, so no source is opened
        // (plans/129, rule 7). A channel whose videos are shown for someone else is still not theirs to connect.
        if (await sourceIsAnothers(tx, { userId: input.userId, network: input.network, accountKey: input.accountId })) throw new ProfileError(TAKEN_BY_ANOTHER);
      }
      await writeConfirmed(tx, input.userId, input.network, confirmed, now);
      await approveIfReadyIn(tx, input.userId);
    });
  } catch (error) {
    if (isTaken(error)) throw new ProfileError(TAKEN_BY_ANOTHER);
    throw error;
  }
  return { nameKey: confirmed.nameKey };
}

/** What an entry holds once its account was proven by signing in, or null when the network's name or number cannot be used. */
function confirmedEntry(network: "tiktok" | "instagram" | "youtube", account: { accountId: string; username: string }, now: Date) {
  const read = readSocialName(network, account.username);
  // The number is the network's own text. It is kept exactly as it came, never read as a number.
  if ("problem" in read || !/^[\x21-\x7e]{1,200}$/.test(account.accountId)) return null;
  return {
    nameTyped: account.username.slice(0, 200),
    nameKey: read.nameKey,
    url: read.url,
    // Left from the days of a code in the bio (plans/106-sign-in-only.md): the table still has these columns, and nothing reads them.
    code: "",
    codeExpiresAt: now,
    claimedAt: null,
    confirmedAt: now,
    confirmedBy: null,
    providerAccountId: account.accountId,
  };
}

/** Whether this person has a host profile, whatever its state. */
export async function isHost(userId: string): Promise<boolean> {
  const [profile] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
  return Boolean(profile);
}

/**
 * Checked with the locks held: the person may have changed while the network was answering. Anyone
 * whose account is open and not paused may connect an account, a host or a customer
 * (plans/129-customers-connect-accounts.md). Says whether the person is a host.
 */
async function activePerson(tx: Tx, userId: string): Promise<{ host: boolean }> {
  const { closed, paused, profile } = await lockedProfile(tx, userId);
  if (closed || paused) throw new ProfileError(ACCOUNTS_REFUSALS.cannotNow);
  return { host: Boolean(profile) };
}

/**
 * The one write that covers every case: whatever the host's entry for this network was, it becomes this account, confirmed.
 *
 * Signing in again with the same account keeps the day it was first proven (plans/62-stand-in-hosts.md, decision
 * 28): the account proven first is the page's heading, and a routine sign-in must not hand the heading to another
 * account. "The same account" is the network's own number for it; for an entry from the days of a code in the bio
 * (plans/106-sign-in-only.md), which has no number yet, the same name. A different account on that network gets a
 * new day. Called with the profile's lock held.
 */
async function writeConfirmed(tx: Tx, userId: string, network: "tiktok" | "instagram" | "youtube", confirmed: NonNullable<ReturnType<typeof confirmedEntry>>, now: Date): Promise<void> {
  const [was] = await tx
    .select({ confirmedAt: schema.socialAccounts.confirmedAt, confirmedBy: schema.socialAccounts.confirmedBy, nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network)));
  const same = was && countsForLive(was) && (was.providerAccountId ? was.providerAccountId === confirmed.providerAccountId : was.nameKey === confirmed.nameKey);
  // (A different account does not inherit "Use as my heading" from the one it replaces. The same account keeps it.)
  // A YouTube channel that is new here is not shown by name until a look has found a public video in it
  // (plans/136-host-intro-video.md, rule 12); that look is due at once. The same channel keeps what is known of it.
  const fresh = network === "youtube" ? { hasPublicVideo: false, publicVideoLookAt: null } : {};
  // Nor does it inherit the other channel's yes to showing its newest videos to the hosts the person books
  // (plans/166, rule 2a). A YouTube channel that is new here is shown to them from this moment (the founder,
  // 1 January 2027: on by default, plans/205-one-videos-slide.md), so the yes is written for this very channel. The
  // same channel keeps the person's own choice, on or off. (A channel from the days of a code in the bio gets its
  // number at this sign-in: it could have no slide before, so it is shown from this moment like a new one.)
  const shown = network === "youtube" && confirmed.providerAccountId && isAccountKey("youtube", confirmed.providerAccountId) ? { hostVideosFor: confirmed.providerAccountId, hostVideosAt: now } : { hostVideosFor: null, hostVideosAt: null };
  const entry = same ? { ...confirmed, confirmedAt: was.confirmedAt, ...(was.providerAccountId ? {} : shown) } : { ...confirmed, isHeading: false, ...shown, ...fresh };
  await tx
    .insert(schema.socialAccounts)
    .values({ userId, network, ...entry })
    .onConflictDoUpdate({ target: [schema.socialAccounts.userId, schema.socialAccounts.network], set: entry });
  // If this is another account than the one the host's photo came from, the photo goes in this same step (plans/29).
  await dropPhotoIfSourceGone(tx, userId);
  // So do the posts made from the videos of an account that was replaced (plans/103-new-videos-as-posts.md).
  await dropSourcesIfAccountGone(tx, userId);
}

/** Said in the phone app when the account that would be saved is no longer the one the host said yes to (her profile changed meanwhile). */
export const SIGN_IN_NOT_THE_ONE = ACCOUNTS_REFUSALS.signInNotTheOne;
export const NO_INSTAGRAM_SHARED = ACCOUNTS_REFUSALS.noInstagramShared;
export const SEVERAL_INSTAGRAM_SHARED = ACCOUNTS_REFUSALS.severalInstagramShared;

/**
 * The host signed in at Meta and shared Instagram accounts with us (plans/28). Which one is
 * taken is decided here, inside the step that saves it and with the profile's lock held, so the
 * choice is never made against an entry that has changed meanwhile: see `chooseAccount`. The
 * account's number and name always come from the same line of Meta's list.
 *
 * The same one write as for TikTok: an entry from the days of a code in the bio, under the same name, stays
 * confirmed and gains the number; a different account replaces the old one in the same step. If
 * the account that was picked is confirmed for another host, the database refuses and nothing
 * changes; no other shared account is taken in its place.
 */
/**
 * `saidYesTo` is for the phone app, where the host is shown the one account's name and says yes to it before
 * anything is saved (src/lib/app-door/sign-in-attempts.ts): the account chosen here, with her profile locked, must
 * be that very one, or nothing is saved. The website does not pass it.
 */
export async function confirmInstagramBySignIn(input: { userId: string; shared: SharedAccount[]; now?: Date; saidYesTo?: string }): Promise<{ nameKey: string }> {
  const now = input.now ?? new Date();
  try {
    return await db.transaction(async (tx) => {
      await activePerson(tx, input.userId);
      const [entry] = await tx
        .select({ nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId })
        .from(schema.socialAccounts)
        .where(and(eq(schema.socialAccounts.userId, input.userId), eq(schema.socialAccounts.network, "instagram")));
      const choice = chooseAccount(input.shared, entry ?? null);
      if (choice.kind === "none_shared") throw new ProfileError(NO_INSTAGRAM_SHARED);
      if (choice.kind === "several") throw new ProfileError(SEVERAL_INSTAGRAM_SHARED);
      if (input.saidYesTo !== undefined && choice.account.username !== input.saidYesTo) throw new ProfileError(SIGN_IN_NOT_THE_ONE);
      const confirmed = confirmedEntry("instagram", choice.account, now);
      if (!confirmed) throw new ProfileError(ACCOUNTS_REFUSALS.answerNotRead, { company: "Meta" });
      await writeConfirmed(tx, input.userId, "instagram", confirmed, now);
      await approveIfReadyIn(tx, input.userId);
      return { nameKey: confirmed.nameKey };
    });
  } catch (error) {
    if (isTaken(error)) throw new ProfileError(TAKEN_BY_ANOTHER);
    throw error;
  }
}

/**
 * A network did not accept our own keys or the permissions we ask for, when a host signed in
 * there. Written down for the founder's page (see refusedBioChecks); nothing else about a sign-in
 * is ever written here.
 */
export async function noteRefusedSignIn(userId: string, network: "tiktok" | "instagram" | "youtube", now: Date): Promise<void> {
  // For Instagram and YouTube the line carries a name of its own, never the network's: the limit on everyone's
  // requests to Instagram for a photo counts the lines named "instagram" (photo.ts), and a sign-in is none of those.
  await db.insert(schema.bioChecks).values({ userId, network: network === "instagram" ? INSTAGRAM_SIGN_IN : network === "youtube" ? YOUTUBE_SIGN_IN : network, startedAt: now, result: "refused" });
}

/** The name, in the table of checks, of a sign-in at Google for a YouTube channel that our own set-up made fail. An event's name, not a network. */
export const YOUTUBE_SIGN_IN = "youtube_sign_in";

/** The name, in the table of checks, of a sign-in at Meta that our own set-up made fail. An event's name, not a network. */
export const INSTAGRAM_SIGN_IN = "instagram_sign_in";
/** And of a request for a host's photo that Meta refused because of our own key or permission (plans/29). Never counted by that limit either. */
export const INSTAGRAM_PHOTO = "instagram_photo";
/** And of a request for a photo that Google refused because of our own key (plans/129-customers-connect-accounts.md). */
export const YOUTUBE_PHOTO = "youtube_photo";

/** All of Instagram together, in an hour: half of what Meta is assumed to allow the whole app. */
export const INSTAGRAM_CHECKS_PER_HOUR = 100;

export type VideosOutcome =
  | "on"
  | "off"
  /** Her channel has to be proven once more by signing in, before its videos can be shown (plans/104-connect-your-youtube.md). */
  | "sign_in"
  /** The account is not on her profile, or not confirmed, any more. */
  | "gone"
  /** That channel's videos are shown for another host already. */
  | "taken";

/**
 * The host's slide "Show my new videos on Connect" for one network (plans/103-new-videos-as-posts.md).
 *
 * Switching off, and switching on an account whose source Connect holds, is one step (`setSourceOn`). Where there
 * is no source yet, it is opened from the lasting number the network gave at her sign-in. A name alone is never
 * trusted for this: a name can pass to another person. An account from the days of a code in the bio has no such
 * number: she signs in once, which opens the source (plans/106-sign-in-only.md).
 */
export async function switchVideos(
  userId: string,
  network: string,
  on: boolean,
  /** Only the check script passes this, to pretend the time. */
  options: { clock?: () => Date } = {},
): Promise<{ outcome: VideosOutcome }> {
  if (!isPostNetwork(network)) return { outcome: "gone" };
  // Nothing can be switched on while the founder has not switched posts on for this network. Off always works.
  if (on && !(await switches()).postsNetworks.includes(network)) return { outcome: "gone" };
  const clock = options.clock ?? (() => new Date());
  const slide = await setSourceOn(userId, network, on, clock());
  if (slide !== "needs_proof") return { outcome: slide };

  const opened = await db.transaction(async (tx) => {
    const { closed, paused, profile } = await lockedProfile(tx, userId);
    // Looked at once more with the lock held: she may have signed in at this very moment, which opened the source.
    // Then nothing is replaced here (replacing would delete the posts made meanwhile): the slide is moved below.
    const [meanwhile] = await tx.select({ id: schema.postSources.id }).from(schema.postSources).where(and(eq(schema.postSources.userId, userId), eq(schema.postSources.network, network)));
    if (meanwhile) return "there" as const;
    const [entry] = await tx
      .select({ nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network), isNotNull(schema.socialAccounts.confirmedAt)));
    // (Paused meanwhile: nothing is opened for a paused account, as at a sign-in. Nor for someone with no host
    // profile: a customer's connected account is used for the photo only, plans/129-customers-connect-accounts.md.)
    if (closed || paused || !profile || !entry) return { outcome: "gone" as const };
    if (!entry.providerAccountId || !isAccountKey(network, entry.providerAccountId)) return { outcome: "sign_in" as const };
    const made = await openSourceInStep(tx, { userId, network, accountKey: entry.providerAccountId, nameKey: entry.nameKey, on: true }, clock());
    return { outcome: made ? ("on" as const) : ("taken" as const) };
  });
  if (opened !== "there") return opened;
  const again = await setSourceOn(userId, network, true, clock());
  return { outcome: again === "needs_proof" ? "gone" : again };
}

/** How often a network did not accept our own key or permission, in the last 24 hours. For the founder's page. */
export async function refusedBioChecks(now: Date): Promise<Array<{ network: string; count: number }>> {
  return db
    .select({ network: schema.bioChecks.network, count: sql<number>`count(*)::int` })
    .from(schema.bioChecks)
    // (A line named "instagram" or "youtube" is from the days when Connect read a bio for a code: it is no sign-in, and is left out.)
    .where(and(eq(schema.bioChecks.result, "refused"), inArray(schema.bioChecks.network, [INSTAGRAM_SIGN_IN, YOUTUBE_SIGN_IN, INSTAGRAM_PHOTO, YOUTUBE_PHOTO, YOUTUBE_INTRO, "tiktok"]), gt(schema.bioChecks.startedAt, new Date(now.getTime() - 24 * 3_600_000))))
    .groupBy(schema.bioChecks.network)
    .orderBy(schema.bioChecks.network);
}

export const HEADING_MUST_COUNT = ACCOUNTS_REFUSALS.headingMustCount;

/**
 * "Use as my heading" (plans/62-stand-in-hosts.md, "Heading choice"): the host picks which of her accounts is the
 * big line a customer goes by. Only an account that counts for her page can be picked (`countsForLive`). She can switch as often as she likes. The mark goes
 * onto this account and off every other one of hers in one step, with her profile locked. It leaves by itself when
 * the account is removed (its line is deleted) or replaced by another account (writeConfirmed).
 */
export async function chooseHeading(userId: string, id: string): Promise<void> {
  const gone = ACCOUNTS_REFUSALS.gone;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ProfileError(gone);
  await db.transaction(async (tx) => {
    const { profile } = await lockedProfile(tx, userId);
    const [mine] = await tx
      .select({ confirmedAt: schema.socialAccounts.confirmedAt, confirmedBy: schema.socialAccounts.confirmedBy })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)));
    // (Only a host has a page with a heading.)
    if (!mine || !profile) throw new ProfileError(gone);
    if (!countsForLive(mine)) throw new ProfileError(HEADING_MUST_COUNT);
    await tx.update(schema.socialAccounts).set({ isHeading: sql`${schema.socialAccounts.id} = ${id}` }).where(eq(schema.socialAccounts.userId, userId));
  });
}

/** The host removes an account. An approved host keeps at least one confirmed account. */
export async function removeSocialName(userId: string, id: string): Promise<{ network: string; photoGone: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return db.transaction(async (tx) => {
    const { profile } = await lockedProfile(tx, userId);
    const [mine] = await tx
      .select({ confirmedAt: schema.socialAccounts.confirmedAt, confirmedBy: schema.socialAccounts.confirmedBy, network: schema.socialAccounts.network })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)));
    if (!mine) return null;
    // (An extra account, one a person confirmed, can always go: the page does not stand on it.)
    if (countsForLive(mine)) await keepOneConfirmed(tx, userId, profile);
    await tx.delete(schema.socialAccounts).where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)));
    // A photo taken from this account goes with it (plans/29). Whether one went is told from in here, where nothing
    // else can change her photo meanwhile: the page then opens "My photo" (plans/192, part 2).
    const photoGone = await dropPhotoIfSourceGone(tx, userId);
    // So do the posts made from its videos (plans/103-new-videos-as-posts.md).
    await dropSourcesIfAccountGone(tx, userId);
    return { network: mine.network, photoGone };
  });
}

/**
 * "Take this account off this profile" (plans/62-stand-in-hosts.md, part 2, decision 21): staff remove a confirmed
 * account from a host's page, so that the real creator can prove it herself. The account's line is deleted, with a
 * photo taken from it. The rule that keeps one confirmed account does not hold here: if it was the last one, an
 * approved page goes back to "pending", which hides it. It goes live again by itself when an account is confirmed
 * (plans/62-stand-in-hosts.md, decision 27): staff suspend the page if it must stay down.
 * The host is emailed, and it is written in the admins' record, all in one step. Nothing moves to anyone else by itself.
 *
 * `nameKey` is the account's name as staff saw it. A host's line for a network keeps its number when she connects
 * another account there, so the name is part of what is asked for: if it has changed, nothing is taken off.
 */
export async function takeAccountOff(input: { id: string; nameKey: string; by: string }): Promise<{ account: string; hidden: boolean; hosting: boolean; emailed: boolean }> {
  const GONE = "That account is no longer confirmed on a profile, or it has changed. Nothing was changed. Reload the page and look again.";
  if (!/^[0-9a-f-]{36}$/i.test(input.id)) throw new ProfileError(GONE);
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ userId: schema.socialAccounts.userId }).from(schema.socialAccounts).where(eq(schema.socialAccounts.id, input.id));
    if (!found) throw new ProfileError(GONE);
    // The person and the profile first, then the account: the order everything here locks in.
    const { profile } = await lockedProfile(tx, found.userId);
    const [taken] = await tx
      .delete(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.id, input.id), eq(schema.socialAccounts.nameKey, input.nameKey), isNotNull(schema.socialAccounts.confirmedAt)))
      .returning({ network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey });
    if (!taken) throw new ProfileError(GONE);
    // A photo taken from this account goes with it (plans/29).
    await dropPhotoIfSourceGone(tx, found.userId);
    // So do the posts made from its videos (plans/103-new-videos-as-posts.md).
    await dropSourcesIfAccountGone(tx, found.userId);
    const hidden = profile?.status === "approved" && (await countingAccounts(tx, found.userId)) === 0;
    if (hidden) await tx.update(schema.hostProfiles).set({ status: "pending", updatedAt: new Date() }).where(eq(schema.hostProfiles.userId, found.userId));
    const account = `${isNetwork(taken.network) ? NETWORKS[taken.network].label : taken.network} @${taken.nameKey}`;
    await recordAdminAction({ adminId: input.by, action: "social account taken off", targetUserId: found.userId, targetId: input.id, detail: `${account}.${hidden ? " No automatically confirmed account is left: the page is hidden." : ""}` }, tx);
    // (Someone with no host profile had connected it for their photo, plans/129: staff can take it off them too, so
    // that an account's real owner is never locked out by the rule "one account, one person".)
    const emailed = await queueAccountTakenOffEmail(tx, { userId: found.userId, accountId: input.id, account, hidden, hosting: Boolean(profile) });
    return { account, hidden, hosting: Boolean(profile), emailed };
  });
}
