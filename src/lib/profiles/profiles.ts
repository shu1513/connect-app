/**
 * Host profiles and social media names: everything that changes them goes
 * through here, so the rules are in one place. (Closing accounts is in closing.ts.)
 */
import { randomInt } from "node:crypto";
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { lockCalendar } from "@/lib/membership/locks";
import { memberPriceFloor } from "@/lib/membership/room";
import { cleanUpEndedMemberships, endMembershipsOf } from "@/lib/membership/state";
import { hostPriceProblem, MAX_PRICE_PER_15_CENTS, topPriceOf, topPriceProblem } from "@/lib/payments/pricing";
import { recordAdminAction } from "@/lib/safety/audit";
import { identityState } from "@/lib/safety/identity";
import { acceptHostAgreementIn, acceptOwedIdentityNoticeIn, AgreementError, type Shown } from "@/legal/accept";
import { queueNoticesFor } from "@/legal/notices";
import { RULES } from "@/lib/terms";
import { sixCountriesOpen, switches } from "@/lib/safety/switches";
import { HOME_COUNTRY, isHostCountry } from "./countries";
import { bioHasCode, bioSettings, isAutomatic, readBio, type BioNetwork, type BioReader, type BioSettings } from "./bio-check";
import { queueAccountTakenOffEmail, queueProfileDecisionEmail, queueTopPriceEmail } from "./emails";
import { handleKey, handleProblem, tidyHandle } from "./handles";
import { noteHostActive } from "./last-active";
import { chooseAccount, type SharedAccount } from "./instagram";
import { chosenLanguages } from "./languages";
import { dropPhotoIfSourceGone } from "./photo-steps";
import { dropSourcesIfAccountGone, openSourceInStep, setSourceOn, sourceOfSignedInStep } from "@/lib/posts/sources";
import { isAccountKey, isPostNetwork } from "@/lib/posts/rules";
import { isNetwork, NETWORKS, readSocialName, type Network } from "./social";
import { tiktokSignInOn } from "./tiktok";
import { youtubeSignInOn } from "./youtube";
import { moneyText } from "@/lib/format";

/** A problem the person can fix. Its message is safe to show them. */
export class ProfileError extends Error {}

export const ABOUT_MAX = 300;
export const NAME_MIN = 2;
export const NAME_MAX = 50;
const SOCIAL_CODE_DAYS = 7;

export type ProfileStatus = "pending" | "approved" | "declined" | "suspended";

export const NO_CONFIRMED_ACCOUNT = "This host has no Instagram, YouTube or TikTok account that was confirmed automatically, so the profile cannot be approved.";
export const LAST_CONFIRMED_ACCOUNT = "Your page needs one confirmed Instagram, TikTok or YouTube account. Confirm another one first, or write to us.";
const TAKEN_BY_ANOTHER_HOST = "That account is already confirmed for another host. If it is yours, write to us.";
/** While TikTok's sign-in is switched on, a TikTok account is proven there and no longer with a code. */
export const USE_TIKTOK_SIGN_IN = "Press \"Connect your TikTok\" to confirm a TikTok account.";
/** The same for a YouTube channel while "Connect your YouTube" is switched on (plans/104-connect-your-youtube.md). */
export const USE_YOUTUBE_SIGN_IN = "Press \"Connect your YouTube\" to confirm a YouTube channel.";

/**
 * The sentence for a network whose accounts are proven by signing in there at this moment, and no longer with a
 * code. Null for every other network: there the code is the way (for Instagram both ways stand side by side).
 */
export function signInInstead(network: string): string | null {
  if (network === "tiktok" && tiktokSignInOn()) return USE_TIKTOK_SIGN_IN;
  if (network === "youtube" && youtubeSignInOn()) return USE_YOUTUBE_SIGN_IN;
  return null;
}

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
 * decision 25): only one that was confirmed automatically, with nobody at Connect looking: by signing in at TikTok
 * or at Meta, or by Connect reading the bio itself (Instagram, YouTube). An account that a person on staff
 * confirmed by reading its bio (X always) is shown on the page as an extra, and does not count: a page could not
 * go live by itself if it waited for a person.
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

function cleanText(typed: string): string {
  // No control, invisible or line-breaking characters; single spaces.
  return typed.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim();
}

/** `topPricePer15Cents` is the highest price this host may set: everyone's, or her own from the founder (plans/48). */
function checkedDetails(input: { displayName: string; about: string; pricePer15Cents: number }, topPricePer15Cents: number) {
  const displayName = cleanText(input.displayName);
  const about = cleanText(input.about);
  if (displayName.length < NAME_MIN || displayName.length > NAME_MAX) {
    throw new ProfileError(`Your display name must be ${NAME_MIN} to ${NAME_MAX} characters long.`);
  }
  if (about.length > ABOUT_MAX) throw new ProfileError(`The "about" text can be at most ${ABOUT_MAX} characters.`);
  const problem = hostPriceProblem(input.pricePer15Cents, topPricePer15Cents);
  if (problem) throw new ProfileError(problem);
  return { displayName, about, pricePer15Cents: input.pricePer15Cents };
}

/** The languages a host ticked, as they are saved (languages.ts): one to five, all from the list. Never guessed, never trimmed. */
function checkedLanguages(sent: readonly string[]): string[] {
  const chosen = chosenLanguages(sent);
  if ("problem" in chosen) throw new ProfileError(chosen.problem);
  return chosen.codes;
}

/** How a host offers calls, by her own statement (plans/46, decision 10). */
export const SELLER_KINDS = ["business", "private"] as const;
export type SellerKind = (typeof SELLER_KINDS)[number];
export const SELLER_KIND_WORDS: Record<SellerKind, string> = { business: "as a business", private: "as a private person, not as a business" };
const NO_SELLER_KIND = "Please say whether you offer calls as a business or as a private person.";

function checkedSellerKind(sent: unknown): SellerKind {
  if (sent !== "business" && sent !== "private") throw new ProfileError(NO_SELLER_KIND);
  return sent;
}

/** What a host's page says about that, or null for a host who has not said. */
export function sellerKindOf(profile: { sellerKind: string | null }): SellerKind | null {
  return profile.sellerKind === "business" || profile.sellerKind === "private" ? profile.sellerKind : null;
}

/** Reads the person with their line locked and refuses a closed or paused account. For steps that write for a host. */
export async function openPersonIn(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: string, options: { alsoPaused?: boolean } = {}): Promise<void> {
  const [person] = await tx.select({ closedAt: schema.user.closedAt, pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
  if (!person || person.closedAt || (person.pausedAt && !options.alsoPaused)) throw new ProfileError("Your account cannot do this at the moment.");
}

/**
 * What a host's page, and the pages where a call with her is asked for, say about how she offers calls: her own
 * statement, which Connect does not check. Null for a host who has not said; then the pages say nothing.
 * Asked by the host's id, so it is the same on her public page and on a hidden page a member can reach.
 */
export async function sellerLine(hostId: string, displayName: string): Promise<string | null> {
  const [row] = await db.select({ sellerKind: schema.hostProfiles.sellerKind }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  const kind = row ? sellerKindOf(row) : null;
  if (!kind) return null;
  return kind === "business"
    ? `${displayName} offers calls as a business.`
    : `${displayName} offers calls as a private person, not as a business. Consumer law about buying from a business may then not apply between you and ${displayName}; Connect's own terms do.`;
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
  input: { handle: string; displayName: string; about: string; pricePer15Cents: number; country: string; languages: readonly string[]; sellerKind: string; /** The Host Agreement as the form showed it, or null when its box was not ticked. */ agreements: Shown | null },
): Promise<void> {
  // Someone who applies has no top price of her own: the founder can only give one to a host there already is.
  const details = { ...checkedDetails(input, MAX_PRICE_PER_15_CENTS), languages: checkedLanguages(input.languages) };
  if (!input.agreements) throw new ProfileError("Please tick the box to accept the Host Agreement.");
  const sellerKind = checkedSellerKind(input.sellerKind);
  const agreements = input.agreements;
  const handle = tidyHandle(input.handle);
  const problem = handleProblem(handle);
  if (problem) throw new ProfileError(problem);
  const country = input.country;
  if (!isHostCountry(country, await sixCountriesOpen())) throw new ProfileError("Choose the country you are based in from the list. For now, hosts can only be paid in those countries.");
  // Someone who started payout setup before applying has a payout account in the United States (only that could be
  // opened without a profile). It cannot serve a host in another country.
  const [started] = await db.select({ accountId: schema.hostSettings.stripeAccountId }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId));
  if (started?.accountId && country !== HOME_COUNTRY) {
    throw new ProfileError("You started setting up a payout account for the United States, so you cannot apply from another country here. Please write to support.");
  }
  try {
    await db.transaction(async (tx) => {
      // The person first, locked (the order of locks everywhere): an account closed or paused a moment ago applies for nothing.
      await openPersonIn(tx, userId);
      // The clock is read with the lock held: a request that waited across the midnight a new Host Agreement takes
      // effect is judged by the moment it writes, and is not written to about a version that is already in force.
      const now = new Date();
      await acceptHostAgreementIn(tx, { userId, shown: agreements, occasion: "host_application", now });
      await tx.insert(schema.hostProfiles).values({ userId, handle, handleKey: handleKey(handle), ...details, country, sellerKind, usConfirmedAt: now });
      // From now on the date of her last sign of life is kept (plans/79-silent-host-is-sent-her-earnings.md): it starts today.
      await noteHostActive(userId, now, tx);
      // A Host Agreement that is coming: the new host is written to about it in this same step (plans/46, part 2).
      await queueNoticesFor(tx, userId, "hosts", now);
      await approveIfReadyIn(tx, userId);
    });
  } catch (error) {
    if (error instanceof AgreementError) throw new ProfileError(error.message);
    if (!isTaken(error)) throw error;
    const [mine] = await db.select({ id: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
    // Taken, blocked and look-alike handles all get the same answer.
    throw new ProfileError(mine ? "You already have a host profile." : "That handle is not available.");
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
  input: { displayName: string; about: string; pricePer15Cents: number; languages: readonly string[]; /** Business or private, when the form asks it. Left as it is when not given. */ sellerKind?: string },
): Promise<void> {
  await db.transaction(async (tx) => {
    // The host's calendar lock first: a membership month is written down under the same lock while it
    // reads this price, so a month can never start at a price above the regular one.
    await lockCalendar(tx, userId);
    const [profile] = await tx.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
    if (!profile) throw new ProfileError("You do not have a host profile yet.");
    // Checked with the profile's lock held, against this host's own top price as it is at this moment (plans/48):
    // the founder's change of it takes the same two locks.
    const details = { ...checkedDetails(input, topPriceOf(profile)), languages: checkedLanguages(input.languages), ...(input.sellerKind === undefined ? {} : { sellerKind: checkedSellerKind(input.sellerKind) }) };
    const floor = await memberPriceFloor(tx, userId);
    if (floor > 0 && details.pricePer15Cents < floor) {
      throw new ProfileError(
        `Your regular price cannot be lower than your member price (${moneyText(floor)} per 15 minutes). Lower the member price first. Your regular price can follow when the months at the old price have ended.`,
      );
    }
    await tx.update(schema.hostProfiles).set({ ...details, updatedAt: new Date() }).where(eq(schema.hostProfiles.userId, userId));
  });
}

const dollars = moneyText;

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
export async function setTopPrice(input: { userId: string; topPricePer15Cents: number | null; by: string }): Promise<{ displayName: string; topPricePer15Cents: number; priceLoweredFrom: number | null; /** Whether the email about a lowered price was written. */ told: boolean }> {
  if (input.topPricePer15Cents !== null) {
    const problem = topPriceProblem(input.topPricePer15Cents);
    if (problem) throw new ProfileError(problem);
  }
  const top = input.topPricePer15Cents ?? MAX_PRICE_PER_15_CENTS;
  return db.transaction(async (tx) => {
    await lockCalendar(tx, input.userId);
    // The person's line before the profile, as everywhere (see lockedProfile): the note in the founder's record
    // points at the person, and writing it with only the profile held could wait for ever on a step that holds the
    // person and waits for the profile (a host answering the Host Agreement box).
    const [person] = await tx.select({ closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId)).for("no key update");
    const [profile] = await tx.select().from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, input.userId)).for("update");
    if (!person || !profile) throw new ProfileError("That host was not found. Nothing was changed.");
    const was = topPriceOf(profile);
    if (was === top) throw new ProfileError(`${profile.displayName}'s top price is already ${dollars(top)} per 15 minutes. Nothing was changed.`);
    const lowered = profile.pricePer15Cents > top;
    if (lowered) {
      const floor = await memberPriceFloor(tx, input.userId);
      if (floor > top) {
        throw new ProfileError(
          `${profile.displayName} has a member price of ${dollars(floor)} per 15 minutes (offered now, or in a member's month that is still open), and a regular price can never be below a member price. Nothing was changed. You can lower the top price to ${dollars(floor)} now; it can go lower once the host has lowered the member price and the months at the old price have ended.`,
        );
      }
    }
    await tx
      .update(schema.hostProfiles)
      .set({ topPricePer15Cents: input.topPricePer15Cents, ...(lowered ? { pricePer15Cents: top } : {}), updatedAt: new Date() })
      .where(eq(schema.hostProfiles.userId, input.userId));
    await recordAdminAction(
      {
        adminId: input.by,
        action: input.topPricePer15Cents === null ? "top price removed" : "top price set",
        targetUserId: input.userId,
        detail: `Top price per 15 minutes: from ${dollars(was)} to ${dollars(top)}.${lowered ? ` The host's price came down from ${dollars(profile.pricePer15Cents)} to ${dollars(top)}.` : ""}`,
      },
      tx,
    );
    // A closed account is not written to; the founder is told that no email went out.
    const told = lowered && !person.closedAt ? await queueTopPriceEmail(tx, { userId: input.userId, topPricePer15Cents: top, priceWas: profile.pricePer15Cents }) : false;
    return { displayName: profile.displayName, topPricePer15Cents: top, priceLoweredFrom: lowered ? profile.pricePer15Cents : null, told };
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
  if (!input.agreements) throw new ProfileError("Please tick the box to accept the Host Agreement.");
  const sellerKind = checkedSellerKind(input.sellerKind);
  const agreements = input.agreements;
  try {
    await db.transaction(async (tx) => {
      await openPersonIn(tx, userId, { alsoPaused: true });
      const [profile] = await tx.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId)).for("update");
      if (!profile) throw new ProfileError("You do not have a host profile yet.");
      // The clock is read with both locks held, as applying does it: an answer that waited across the midnight a new
      // Host Agreement takes effect is judged by the moment it writes, and never records the version of the day before.
      const now = new Date();
      await acceptHostAgreementIn(tx, { userId, shown: agreements, occasion: "host_new_version", now });
      // A host who passed the identity check under an earlier notice accepts the one in effect with the same tick (plans/62-stand-in-hosts.md, decision 19).
      await acceptOwedIdentityNoticeIn(tx, { userId, shown: agreements, now });
      await tx.update(schema.hostProfiles).set({ sellerKind, updatedAt: now }).where(eq(schema.hostProfiles.userId, userId));
    });
  } catch (error) {
    if (error instanceof AgreementError) throw new ProfileError(error.message);
    throw error;
  }
}

/** The host's own switch. Hiding stops people finding the profile; calls already booked still happen. */
export async function setProfileHidden(userId: string, hidden: boolean): Promise<void> {
  await db.update(schema.hostProfiles).set({ hidden, updatedAt: new Date() }).where(eq(schema.hostProfiles.userId, userId));
}

/**
 * A page goes live by itself (plans/62-stand-in-hosts.md, decision 24): a "pending" page whose owner has at least
 * one account that was confirmed automatically (`countsForLive`: Instagram, YouTube or TikTok, by sign-in or by
 * Connect reading the bio), and whose account is neither paused nor closed, becomes "approved", and the host gets
 * the email that exists. No person looks, and no name is compared with anything.
 *
 * The identity check is no longer asked for here (plans/82-id-check-before-the-first-call.md, the founder's
 * decision of 4 December 2026): a page may be live before it. What needs a passed check is every step that fixes
 * a call or takes money for her: accepting a request, "available now", a membership, a kept or proposed time.
 *
 * Asked right after each step that can make it true, inside that step's own database step, so the two are there
 * together or not at all: an account is confirmed by sign-in or by Connect reading the bio, an adult identity
 * result is saved, a profile is made, staff lift a pause. (Not when staff confirm an account by reading its bio:
 * such an account does not count.) It takes the person's and the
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
 * accounts that were confirmed automatically come before the extras a person confirmed (X always), so the heading
 * is an account the page stands on (`countsForLive`). Among those, the one she picked comes first ("Use as my
 * heading", `chooseHeading`), then the one proven first. `headingChoice` in heading.ts says the same in plain code.
 */
export const FIRST_PROVEN = [asc(sql`${schema.socialAccounts.confirmedBy} is not null`), desc(schema.socialAccounts.isHeading), asc(schema.socialAccounts.confirmedAt), asc(schema.socialAccounts.id)] as const;

export type PublicProfile = {
  /** Used by the server to look up open times. Never put in a page. */
  userId: string;
  handle: string;
  displayName: string;
  about: string;
  pricePer15Cents: number;
  freeCancelMinutes: number;
  /** The codes of the languages the host can hold a call in (languages.ts). Empty for a host who has not chosen yet. */
  languages: string[];
  /** Her confirmed accounts, in the order of `FIRST_PROVEN`: the one at the front is the page's heading. */
  socials: Array<{ network: Network; label: string; name: string; url: string }>;
};

/**
 * What anyone may see of a host, or null. Null for a handle that does not
 * exist and for a profile that is waiting, declined, hidden or suspended, or
 * whose account is closed: from outside they all look the same.
 */
export async function publicProfile(typedHandle: string): Promise<PublicProfile | null> {
  const handle = tidyHandle(typedHandle);
  if (handleProblem(handle)) return null;
  // Only the columns that are public are ever read here.
  const [row] = await db
    .select({
      userId: schema.hostProfiles.userId,
      handle: schema.hostProfiles.handle,
      displayName: schema.hostProfiles.displayName,
      about: schema.hostProfiles.about,
      pricePer15Cents: schema.hostProfiles.pricePer15Cents,
      languages: schema.hostProfiles.languages,
      freeCancelMinutes: schema.hostSettings.freeCancelMinutes,
    })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId))
    .leftJoin(schema.hostSettings, eq(schema.hostSettings.userId, schema.hostProfiles.userId))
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
    .select({ network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey, url: schema.socialAccounts.url })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, row.userId), isNotNull(schema.socialAccounts.confirmedAt)))
    // The first one is the page's heading (plans/62-stand-in-hosts.md, decision 28): the one she picked, else the one proven first.
    .orderBy(...FIRST_PROVEN);
  return {
    userId: row.userId,
    handle: row.handle,
    displayName: row.displayName,
    about: row.about,
    pricePer15Cents: row.pricePer15Cents,
    freeCancelMinutes: row.freeCancelMinutes ?? 0,
    languages: row.languages,
    socials: socials
      .filter((s) => isNetwork(s.network))
      .map((s) => ({ network: s.network as Network, label: NETWORKS[s.network as Network].label, name: s.nameKey, url: s.url })),
  };
}

// ---------------------------------------------------------------------------
// Social media names
// ---------------------------------------------------------------------------

function newProofCode(): string {
  // Unpredictable, and without letters or digits that look alike.
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let code = "";
  for (let i = 0; i < 10; i++) code += alphabet[randomInt(alphabet.length)];
  return `connect-${code}`;
}

/**
 * A host says "this account is mine". We give them a fresh code to put in
 * that account's bio. Changing the name always starts the proof again, so an
 * approved host cannot change the name of their only confirmed account.
 */
export async function addSocialName(userId: string, network: string, typed: string): Promise<void> {
  if (!isNetwork(network)) throw new ProfileError("Choose one of the listed networks.");
  // Before anything else is looked at, also the name that is already confirmed.
  const elsewhere = signInInstead(network);
  if (elsewhere) throw new ProfileError(elsewhere);
  const read = readSocialName(network, typed);
  if ("problem" in read) throw new ProfileError(read.problem);

  await db.transaction(async (tx) => {
    const { profile } = await lockedProfile(tx, userId);
    const [mine] = await tx
      .select()
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network)));
    if (mine?.nameKey === read.nameKey && mine.confirmedAt) return; // already confirmed: nothing to do

    const [taken] = await tx
      .select({ id: schema.socialAccounts.id })
      .from(schema.socialAccounts)
      .where(
        and(eq(schema.socialAccounts.network, network), eq(schema.socialAccounts.nameKey, read.nameKey), isNotNull(schema.socialAccounts.confirmedAt)),
      );
    if (taken) throw new ProfileError(TAKEN_BY_ANOTHER_HOST);
    if (mine && countsForLive(mine)) await keepOneConfirmed(tx, userId, profile);

    const fresh = {
      nameTyped: typed.trim().slice(0, 200),
      nameKey: read.nameKey,
      url: read.url,
      code: newProofCode(),
      codeExpiresAt: new Date(Date.now() + SOCIAL_CODE_DAYS * 24 * 3_600_000),
      claimedAt: null,
      confirmedAt: null,
      confirmedBy: null,
      // A proof by signing in belonged to the old name; it goes with the rest of the old proof.
      providerAccountId: null,
      // So does "Use as my heading": the heading falls back to the first account that is confirmed automatically.
      isHeading: false,
    };
    await tx
      .insert(schema.socialAccounts)
      .values({ userId, network, ...fresh })
      .onConflictDoUpdate({ target: [schema.socialAccounts.userId, schema.socialAccounts.network], set: fresh });
    // A photo taken from the account that was confirmed here until now goes with it (plans/29).
    await dropPhotoIfSourceGone(tx, userId);
    // So do the posts made from its videos (plans/103-new-videos-as-posts.md).
    await dropSourcesIfAccountGone(tx, userId);
  });
}

/**
 * The host signed in at the network (TikTok), and the network told us which account that is. The
 * account is confirmed for this host at once: there is nothing for the founder to look at.
 * `accountId` is the network's own number for the account, `username` its name today.
 *
 * One write covers every case. Whatever the host's entry for this network was (none, waiting for
 * a code, confirmed by hand, the same account under an older name, or a different account), it
 * becomes this account, confirmed. A confirmed entry is replaced by a confirmed entry in the same
 * step, so the host is never without a confirmed account in between; the rule about an approved
 * host's last confirmed account is therefore not applied here. If the name or the number is
 * confirmed for another host, the database refuses and nothing changes.
 */
export async function confirmSocialByLogin(input: { userId: string; network: "tiktok" | "youtube"; accountId: string; username: string; now?: Date }): Promise<{ nameKey: string }> {
  const now = input.now ?? new Date();
  // (A YouTube channel is kept only under a channel's lasting number: nothing else is ever held to be one.)
  const confirmed = input.network === "youtube" && !isAccountKey("youtube", input.accountId) ? null : confirmedEntry(input.network, input, now);
  if (!confirmed) throw new ProfileError(`${input.network === "youtube" ? "Google" : "TikTok"}'s answer could not be read. Nothing was changed.`);
  try {
    await db.transaction(async (tx) => {
      await activeHost(tx, input.userId);
      // Her new videos are shown as posts from this moment (plans/103-new-videos-as-posts.md): the channel's lasting
      // number is the one the network itself just gave. While the founder has not switched posts on for this
      // network, the source is kept switched off: she was told nothing. Before the account is written, so that the
      // source of this same channel under an older name is kept and not swept away with the old name.
      if (isPostNetwork(input.network)) {
        const on = (await switches(tx)).postsNetworks.some((named) => named === input.network);
        const hers = await sourceOfSignedInStep(tx, { userId: input.userId, network: input.network, accountKey: input.accountId, nameKey: confirmed.nameKey, on }, now);
        // The channel's videos are shown for another host already (a channel that changed hands, proven there with a
        // code under its old name): nothing of this step is kept, also not the removal of her own older source.
        if (!hers) throw new ProfileError(TAKEN_BY_ANOTHER_HOST);
      }
      await writeConfirmed(tx, input.userId, input.network, confirmed);
      await approveIfReadyIn(tx, input.userId);
    });
  } catch (error) {
    if (isTaken(error)) throw new ProfileError(TAKEN_BY_ANOTHER_HOST);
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
    // The code way is not in play for this entry: a code nobody is shown, already run out.
    code: newProofCode(),
    codeExpiresAt: now,
    claimedAt: null,
    confirmedAt: now,
    confirmedBy: null,
    providerAccountId: account.accountId,
  };
}

/** Checked with the locks held: the person may have changed while the network was answering. */
async function activeHost(tx: Tx, userId: string): Promise<void> {
  const { closed, paused, profile } = await lockedProfile(tx, userId);
  if (closed || paused) throw new ProfileError("Your account cannot do this at the moment. Nothing was changed.");
  if (!profile) throw new ProfileError("Fill in your host profile first.");
}

/**
 * The one write that covers every case: whatever the host's entry for this network was, it becomes this account, confirmed.
 *
 * Signing in again with the same account keeps the day it was first proven (plans/62-stand-in-hosts.md, decision
 * 28): the account proven first is the page's heading, and a routine sign-in must not hand the heading to another
 * account. "The same account" is the network's own number for it; for an entry proven with a code, which has no
 * number yet, the same name. A different account on that network gets a new day. So does an account that a person on
 * staff had confirmed until now: it is proven automatically from this moment, not from the day staff read its bio,
 * and must not take the heading from an account that was proven automatically before it. Called with the profile's
 * lock held.
 */
async function writeConfirmed(tx: Tx, userId: string, network: "tiktok" | "instagram" | "youtube", confirmed: NonNullable<ReturnType<typeof confirmedEntry>>): Promise<void> {
  const [was] = await tx
    .select({ confirmedAt: schema.socialAccounts.confirmedAt, confirmedBy: schema.socialAccounts.confirmedBy, nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network)));
  const same = was && countsForLive(was) && (was.providerAccountId ? was.providerAccountId === confirmed.providerAccountId : was.nameKey === confirmed.nameKey);
  // (A different account does not inherit "Use as my heading" from the one it replaces. The same account keeps it.)
  const entry = same ? { ...confirmed, confirmedAt: was.confirmedAt } : { ...confirmed, isHeading: false };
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
export const SIGN_IN_NOT_THE_ONE = "Your profile changed in the meantime. Nothing was changed. Please start again.";
export const NO_INSTAGRAM_SHARED = "Meta did not share an Instagram account with us. Nothing was changed. It must be a Creator or Business account.";
export const SEVERAL_INSTAGRAM_SHARED = "You shared more than one Instagram account. Nothing was changed. Please try again and share only the one for your page.";

/**
 * The host signed in at Meta and shared Instagram accounts with us (plans/28). Which one is
 * taken is decided here, inside the step that saves it and with the profile's lock held, so the
 * choice is never made against an entry that has changed meanwhile: see `chooseAccount`. The
 * account's number and name always come from the same line of Meta's list.
 *
 * The same one write as for TikTok: an entry confirmed with the code under the same name stays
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
      await activeHost(tx, input.userId);
      const [entry] = await tx
        .select({ nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId })
        .from(schema.socialAccounts)
        .where(and(eq(schema.socialAccounts.userId, input.userId), eq(schema.socialAccounts.network, "instagram")));
      const choice = chooseAccount(input.shared, entry ?? null);
      if (choice.kind === "none_shared") throw new ProfileError(NO_INSTAGRAM_SHARED);
      if (choice.kind === "several") throw new ProfileError(SEVERAL_INSTAGRAM_SHARED);
      if (input.saidYesTo !== undefined && choice.account.username !== input.saidYesTo) throw new ProfileError(SIGN_IN_NOT_THE_ONE);
      const confirmed = confirmedEntry("instagram", choice.account, now);
      if (!confirmed) throw new ProfileError("Meta's answer could not be read. Nothing was changed.");
      await writeConfirmed(tx, input.userId, "instagram", confirmed);
      await approveIfReadyIn(tx, input.userId);
      return { nameKey: confirmed.nameKey };
    });
  } catch (error) {
    if (isTaken(error)) throw new ProfileError(TAKEN_BY_ANOTHER_HOST);
    throw error;
  }
}

/**
 * A network did not accept our own keys or the permissions we ask for, when a host signed in
 * there. Written down for the founder's page (see refusedBioChecks); nothing else about a sign-in
 * is ever written here.
 */
export async function noteRefusedSignIn(userId: string, network: "tiktok" | "instagram" | "youtube", now: Date): Promise<void> {
  // For Instagram and YouTube the line carries a name of its own, never the network's: the bio check's limits count
  // the lines named "instagram" and "youtube", and a sign-in that failed read no bio and must not use any of them up.
  await db.insert(schema.bioChecks).values({ userId, network: network === "instagram" ? INSTAGRAM_SIGN_IN : network === "youtube" ? YOUTUBE_SIGN_IN : network, startedAt: now, result: "refused" });
}

/** The name, in the table of checks, of a sign-in at Google for a YouTube channel that our own set-up made fail. An event's name, not a network. */
export const YOUTUBE_SIGN_IN = "youtube_sign_in";

/** The name, in the table of checks, of a sign-in at Meta that our own set-up made fail. An event's name, not a network. */
export const INSTAGRAM_SIGN_IN = "instagram_sign_in";
/** And of a request for a host's photo that Meta refused because of our own key or permission (plans/29). Never counted by the bio check's limits either. */
export const INSTAGRAM_PHOTO = "instagram_photo";

/** One person can have this many automatic checks in an hour, and no two for the same network closer together than this. */
export const BIO_CHECKS_PER_HOUR = 10;
export const BIO_CHECK_SECONDS_APART = 30;
/** All of Instagram together, in an hour: half of what Meta is assumed to allow the whole app. */
export const INSTAGRAM_CHECKS_PER_HOUR = 100;

export type SocialReadyOutcome =
  /** Not an automatic network (or its settings are missing): the founder is asked to look, as before. */
  | "waiting"
  | "confirmed"
  | "not_found"
  | "no_account"
  /** The network could not be asked, or did not accept us. */
  | "unavailable"
  | "too_soon"
  | "limit"
  /** The limit for everyone together is reached. */
  | "busy"
  /** The entry is not there any more, was changed while we looked, or its code has run out. */
  | "gone"
  | "taken";

/**
 * The host says the code is in place. Which way it goes is decided here, from the entry itself and
 * the settings, never from which button was pressed: Instagram and YouTube are looked at by Connect
 * at once (when their settings are there), everything else goes to the founder as before.
 */
export async function socialNameReady(
  userId: string,
  id: string,
  /** Only the check script passes these, to pretend the networks' answers, the settings and the time. */
  options: { read?: BioReader; settings?: BioSettings; clock?: () => Date } = {},
): Promise<{ outcome: SocialReadyOutcome; network: string; nameKey: string }> {
  const gone = "That account is no longer on your profile.";
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ProfileError(gone);
  const [entry] = await db
    .select({ network: schema.socialAccounts.network, nameKey: schema.socialAccounts.nameKey })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)));
  if (!entry) throw new ProfileError(gone);
  // A network that is proven by signing in there has no "the code is in": decided from the entry itself, so a form
  // from a page left open cannot start a check of a code, nor put a request on the founder's list.
  const elsewhere = signInInstead(entry.network);
  if (elsewhere) throw new ProfileError(elsewhere);
  if (!isAutomatic(entry.network, options.settings ?? bioSettings())) {
    await markSocialNameReady(userId, id);
    return { outcome: "waiting", ...entry };
  }
  const checked = await checkBioNow(userId, id, entry.network, options.read ?? readBio, options.clock ?? (() => new Date()));
  return { outcome: checked.outcome, network: entry.network, nameKey: checked.nameKey ?? entry.nameKey };
}

/**
 * The limits on reading bios, and the line that says a check starts. Called with the locks of a check held
 * (all of Instagram first, then the person), in the step that has just found the entry.
 */
async function startBioCheck(tx: Tx, userId: string, network: BioNetwork, now: Date): Promise<"too_soon" | "limit" | "busy" | { id: string }> {
  // A check counts from the moment it starts, whether or not it has ended and however it ended.
  const hourAgo = new Date(now.getTime() - 3_600_000);
  const mine = await tx
    .select({ network: schema.bioChecks.network, startedAt: schema.bioChecks.startedAt })
    .from(schema.bioChecks)
    .where(and(eq(schema.bioChecks.userId, userId), inArray(schema.bioChecks.network, ["instagram", "youtube"]), gt(schema.bioChecks.startedAt, hourAgo)))
    .orderBy(desc(schema.bioChecks.startedAt));
  const lastHere = mine.find((check) => check.network === network);
  if (lastHere && now.getTime() - lastHere.startedAt.getTime() < BIO_CHECK_SECONDS_APART * 1000) return "too_soon";
  if (mine.length >= BIO_CHECKS_PER_HOUR) return "limit";
  if (network === "instagram") {
    const [all] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.bioChecks)
      .where(and(eq(schema.bioChecks.network, "instagram"), gt(schema.bioChecks.startedAt, hourAgo)));
    if (all.n >= INSTAGRAM_CHECKS_PER_HOUR) return "busy";
  }
  const [check] = await tx.insert(schema.bioChecks).values({ userId, network, startedAt: now }).returning({ id: schema.bioChecks.id });
  return check;
}

/**
 * Connect looks at the account's bio itself and confirms the entry when the code is there.
 *
 * 1. One short step under two locks (all of Instagram first, then the person): find the entry,
 *    check the limits, and write down that a check starts. Only then is the network asked.
 * 2. The network is asked outside any database step, so nothing is held while waiting for it.
 * 3. The entry is confirmed with one guarded change: only if it is still this person's, with the
 *    name and the code that were looked for, not confirmed, and its code not run out. In the same
 *    database step, with the person's and the profile's locks taken first, the page goes live if
 *    this was the last thing missing (`approveIfReadyIn`).
 * A failure of any kind confirms nothing.
 */
async function checkBioNow(
  userId: string,
  id: string,
  network: BioNetwork,
  read: BioReader,
  clock: () => Date,
): Promise<{ outcome: Exclude<SocialReadyOutcome, "waiting">; nameKey?: string }> {
  const reserved = await db.transaction(async (tx) => {
    if (network === "instagram") await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"bio-check:instagram:global"}))`);
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`bio-check:user:${userId}`}))`);
    // Read with the locks held, never before waiting for them.
    const now = clock();
    const [entry] = await tx
      .select({ nameKey: schema.socialAccounts.nameKey, code: schema.socialAccounts.code })
      .from(schema.socialAccounts)
      .where(
        and(
          eq(schema.socialAccounts.id, id),
          eq(schema.socialAccounts.userId, userId),
          eq(schema.socialAccounts.network, network),
          isNull(schema.socialAccounts.confirmedAt),
          gt(schema.socialAccounts.codeExpiresAt, now),
        ),
      );
    if (!entry) return "gone" as const;
    const checkId = await startBioCheck(tx, userId, network, now);
    return typeof checkId === "string" ? checkId : { checkId: checkId.id, nameKey: entry.nameKey, code: entry.code };
  });
  if (typeof reserved === "string") return { outcome: reserved };

  const answer = await read(network, reserved.nameKey).catch(() => ({ kind: "unavailable" as const }));
  const found = answer.kind === "bio" && bioHasCode(answer.text, reserved.code);
  const result = answer.kind === "bio" ? (found ? "found" : "not_found") : answer.kind;
  await db.update(schema.bioChecks).set({ result }).where(eq(schema.bioChecks.id, reserved.checkId));
  if (answer.kind !== "bio") return { outcome: answer.kind === "no_account" ? "no_account" : "unavailable", nameKey: reserved.nameKey };
  if (!found) return { outcome: "not_found", nameKey: reserved.nameKey };

  try {
    const confirmed = await db.transaction(async (tx) => {
      // The person and the profile first, then the account: the order everything here locks in.
      const { closed } = await lockedProfile(tx, userId);
      const at = clock();
      const changed = await tx
        .update(schema.socialAccounts)
        .set({ confirmedAt: at, confirmedBy: null, claimedAt: null })
        .where(
          and(
            eq(schema.socialAccounts.id, id),
            eq(schema.socialAccounts.userId, userId),
            eq(schema.socialAccounts.network, network),
            eq(schema.socialAccounts.nameKey, reserved.nameKey),
            eq(schema.socialAccounts.code, reserved.code),
            isNull(schema.socialAccounts.confirmedAt),
            gt(schema.socialAccounts.codeExpiresAt, at),
          ),
        )
        .returning({ id: schema.socialAccounts.id });
      if (changed.length > 0) await approveIfReadyIn(tx, userId);
      // Her new videos are shown as posts from this moment (plans/103-new-videos-as-posts.md, the founder's decision
      // of 8 December 2026). The channel's lasting number comes from the very answer that proved the account.
      // While the founder has not switched posts on for this network, the source is kept switched off: she was told nothing.
      // (Not for an account that was closed while the network answered: closing deleted its sources, and none comes back.)
      if (changed.length > 0 && !closed) {
        const on = (await switches(tx)).postsNetworks.some((named) => named === network);
        await openSourceInStep(tx, { userId, network, accountKey: answer.accountKey, nameKey: reserved.nameKey, on }, at);
      }
      return changed.length > 0;
    });
    return { outcome: confirmed ? "confirmed" : "gone", nameKey: reserved.nameKey };
  } catch (error) {
    // The name was confirmed for another host in the meantime: the database itself refuses a second owner.
    if (isTaken(error)) return { outcome: "taken", nameKey: reserved.nameKey };
    throw error;
  }
}

export type VideosOutcome =
  | "on"
  | "off"
  /** Her channel has to be proven once by signing in, before its videos can be shown (plans/104-connect-your-youtube.md). */
  | "sign_in"
  /** Her proof code is no longer in the account's bio. It has to be there once more. */
  | "not_found"
  | "no_account"
  | "unavailable"
  | "too_soon"
  | "limit"
  | "busy"
  /** The account is not on her profile, or not confirmed, any more. */
  | "gone"
  /** That channel's videos are shown for another host already. */
  | "taken";

/**
 * The host's slide "Show my new videos on Connect" for one network (plans/103-new-videos-as-posts.md).
 *
 * Switching off, and switching on an account whose lasting number Connect holds, is one step (`setSourceOn`).
 * An account that was confirmed before Connect kept that number, or by a person on staff, has none. A name alone
 * is never trusted for this: a name can pass to another person. So the account is read once more, and the number
 * is taken only from an answer that carries her proof code, the same proof as on the day she confirmed it. The
 * reading counts towards the same limits as every other check of a bio.
 *
 * `code` is given with "not_found": the code she has to put back.
 */
export async function switchVideos(
  userId: string,
  network: string,
  on: boolean,
  /** Only the check script passes these, to pretend the network's answer and the time. */
  options: { read?: BioReader; clock?: () => Date } = {},
): Promise<{ outcome: VideosOutcome; code?: string }> {
  if (!isPostNetwork(network)) return { outcome: "gone" };
  // Nothing can be switched on while the founder has not switched posts on for this network. Off always works.
  if (on && !(await switches()).postsNetworks.includes(network)) return { outcome: "gone" };
  const clock = options.clock ?? (() => new Date());
  const slide = await setSourceOn(userId, network, on, clock());
  if (slide !== "needs_proof") return { outcome: slide };

  // A network that is proven by signing in: the lasting number is the one the network gave at her sign-in, and no
  // bio is read. An account from before, confirmed with a code, has none: she signs in once, which opens the source.
  if (signInInstead(network)) {
    const opened = await db.transaction(async (tx) => {
      const { closed } = await lockedProfile(tx, userId);
      // Looked at once more with the lock held: she may have signed in at this very moment, which opened the source.
      // Then nothing is replaced here (replacing would delete the posts made meanwhile): the slide is moved below.
      const [meanwhile] = await tx.select({ id: schema.postSources.id }).from(schema.postSources).where(and(eq(schema.postSources.userId, userId), eq(schema.postSources.network, network)));
      if (meanwhile) return "there" as const;
      const [entry] = await tx
        .select({ nameKey: schema.socialAccounts.nameKey, providerAccountId: schema.socialAccounts.providerAccountId })
        .from(schema.socialAccounts)
        .where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network), isNotNull(schema.socialAccounts.confirmedAt)));
      if (closed || !entry) return { outcome: "gone" as const };
      if (!entry.providerAccountId || !isAccountKey(network, entry.providerAccountId)) return { outcome: "sign_in" as const };
      const made = await openSourceInStep(tx, { userId, network, accountKey: entry.providerAccountId, nameKey: entry.nameKey, on: true }, clock());
      return { outcome: made ? ("on" as const) : ("taken" as const) };
    });
    if (opened !== "there") return opened;
    const again = await setSourceOn(userId, network, true, clock());
    return { outcome: again === "needs_proof" ? "gone" : again };
  }

  const herEntry = (tx: Tx | typeof db) =>
    tx
      .select({ nameKey: schema.socialAccounts.nameKey, code: schema.socialAccounts.code })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network), isNotNull(schema.socialAccounts.confirmedAt)));
  const reserved = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`bio-check:user:${userId}`}))`);
    const [entry] = await herEntry(tx);
    if (!entry) return "gone" as const;
    const check = await startBioCheck(tx, userId, network, clock());
    return typeof check === "string" ? check : { checkId: check.id, ...entry };
  });
  if (typeof reserved === "string") return { outcome: reserved };

  const answer = await (options.read ?? readBio)(network, reserved.nameKey).catch(() => ({ kind: "unavailable" as const }));
  const found = answer.kind === "bio" && bioHasCode(answer.text, reserved.code);
  await db.update(schema.bioChecks).set({ result: answer.kind === "bio" ? (found ? "found" : "not_found") : answer.kind }).where(eq(schema.bioChecks.id, reserved.checkId));
  if (answer.kind !== "bio") return { outcome: answer.kind === "no_account" ? "no_account" : "unavailable" };
  if (!found) return { outcome: "not_found", code: reserved.code };
  // A good answer without a usable number: nothing can be opened from it.
  if (!answer.accountKey) return { outcome: "unavailable" };

  return db.transaction(async (tx) => {
    // The person and the profile first, then the account: the order everything here locks in.
    const { closed } = await lockedProfile(tx, userId);
    const [entry] = await herEntry(tx);
    // (An account closed while the network answered gets nothing opened: closing deleted its sources.)
    if (closed || !entry || entry.nameKey !== reserved.nameKey || entry.code !== reserved.code) return { outcome: "gone" as const };
    const opened = await openSourceInStep(tx, { userId, network, accountKey: answer.accountKey, nameKey: reserved.nameKey, on: true }, clock());
    return { outcome: opened ? ("on" as const) : ("taken" as const) };
  });
}

/** How often a network did not accept our own key or permission, in the last 24 hours. For the founder's page. */
export async function refusedBioChecks(now: Date): Promise<Array<{ network: string; count: number }>> {
  return db
    .select({ network: schema.bioChecks.network, count: sql<number>`count(*)::int` })
    .from(schema.bioChecks)
    .where(and(eq(schema.bioChecks.result, "refused"), gt(schema.bioChecks.startedAt, new Date(now.getTime() - 24 * 3_600_000))))
    .groupBy(schema.bioChecks.network)
    .orderBy(schema.bioChecks.network);
}

/**
 * The host says the code is now in the account's bio. The founder is then asked to look.
 * (The by-hand way. The Hosting page goes through socialNameReady, which decides which way applies.)
 */
export async function markSocialNameReady(userId: string, id: string): Promise<void> {
  if (tiktokSignInOn() || youtubeSignInOn()) {
    // Decided from the entry itself, so a form from an old page cannot put a new TikTok or YouTube request on the founder's list.
    const [entry] = /^[0-9a-f-]{36}$/i.test(id)
      ? await db.select({ network: schema.socialAccounts.network }).from(schema.socialAccounts).where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)))
      : [];
    const elsewhere = entry ? signInInstead(entry.network) : null;
    if (elsewhere) throw new ProfileError(elsewhere);
  }
  const changed = await db
    .update(schema.socialAccounts)
    .set({ claimedAt: new Date() })
    .where(
      and(
        eq(schema.socialAccounts.id, id),
        eq(schema.socialAccounts.userId, userId),
        isNull(schema.socialAccounts.confirmedAt),
        gt(schema.socialAccounts.codeExpiresAt, new Date()),
      ),
    )
    .returning({ id: schema.socialAccounts.id });
  if (changed.length === 0) throw new ProfileError("That code has run out. Add the account again to get a new one.");
}

export const HEADING_MUST_COUNT = "Only an Instagram, TikTok or YouTube account that we confirmed automatically can be your heading.";

/**
 * "Use as my heading" (plans/62-stand-in-hosts.md, "Heading choice"): the host picks which of her accounts is the
 * big line a customer goes by. Only an account that counts for her page can be picked (`countsForLive`): never an
 * X account, or any other that a person at Connect confirmed. She can switch as often as she likes. The mark goes
 * onto this account and off every other one of hers in one step, with her profile locked. It leaves by itself when
 * the account is removed (its line is deleted) or replaced by another account (addSocialName, writeConfirmed).
 */
export async function chooseHeading(userId: string, id: string): Promise<void> {
  const gone = "That account is no longer on your profile.";
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ProfileError(gone);
  await db.transaction(async (tx) => {
    await lockedProfile(tx, userId);
    const [mine] = await tx
      .select({ confirmedAt: schema.socialAccounts.confirmedAt, confirmedBy: schema.socialAccounts.confirmedBy })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)));
    if (!mine) throw new ProfileError(gone);
    if (!countsForLive(mine)) throw new ProfileError(HEADING_MUST_COUNT);
    await tx.update(schema.socialAccounts).set({ isHeading: sql`${schema.socialAccounts.id} = ${id}` }).where(eq(schema.socialAccounts.userId, userId));
  });
}

/** The host removes an account. An approved host keeps at least one confirmed account. */
export async function removeSocialName(userId: string, id: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await db.transaction(async (tx) => {
    const { profile } = await lockedProfile(tx, userId);
    const [mine] = await tx
      .select({ confirmedAt: schema.socialAccounts.confirmedAt, confirmedBy: schema.socialAccounts.confirmedBy })
      .from(schema.socialAccounts)
      .where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)));
    if (!mine) return;
    // (An extra account, one a person confirmed, can always go: the page does not stand on it.)
    if (countsForLive(mine)) await keepOneConfirmed(tx, userId, profile);
    await tx.delete(schema.socialAccounts).where(and(eq(schema.socialAccounts.id, id), eq(schema.socialAccounts.userId, userId)));
    // A photo taken from this account goes with it (plans/29).
    await dropPhotoIfSourceGone(tx, userId);
    // So do the posts made from its videos (plans/103-new-videos-as-posts.md).
    await dropSourcesIfAccountGone(tx, userId);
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
export async function takeAccountOff(input: { id: string; nameKey: string; by: string }): Promise<{ account: string; hidden: boolean }> {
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
    await queueAccountTakenOffEmail(tx, { userId: found.userId, accountId: input.id, account, hidden });
    return { account, hidden };
  });
}

/**
 * Staff have seen the code in the bio and confirm the name. `nameKey`
 * and `code` are what staff were looking at: if the host changed the
 * name, or the code was replaced or has run out, nothing is confirmed.
 *
 * An account confirmed this way is shown on the host's page as an extra. It does not count for the page going
 * live (`countsForLive`; the founder, 30 November 2026), so nothing is asked of the page here.
 */
export async function confirmSocialName(input: { id: string; nameKey: string; code: string; by: string }): Promise<void> {
  try {
    const changed = await db
      .update(schema.socialAccounts)
      .set({ confirmedAt: new Date(), confirmedBy: input.by })
      .where(
        and(
          eq(schema.socialAccounts.id, input.id),
          eq(schema.socialAccounts.nameKey, input.nameKey),
          eq(schema.socialAccounts.code, input.code),
          gt(schema.socialAccounts.codeExpiresAt, new Date()),
          isNotNull(schema.socialAccounts.claimedAt),
          isNull(schema.socialAccounts.confirmedAt),
        ),
      )
      .returning({ id: schema.socialAccounts.id });
    if (changed.length === 0) throw new ProfileError("That request has changed, run out, or is no longer waiting. Nothing was confirmed.");
  } catch (error) {
    if (isTaken(error)) throw new ProfileError(TAKEN_BY_ANOTHER_HOST);
    throw error;
  }
}

/**
 * The founder did not find the code. The host can try again with the same
 * code until it runs out. Like confirming, this only applies to the request
 * the founder was looking at.
 */
export async function rejectSocialName(input: { id: string; nameKey: string; code: string }): Promise<void> {
  const changed = await db
    .update(schema.socialAccounts)
    .set({ claimedAt: null })
    .where(
      and(
        eq(schema.socialAccounts.id, input.id),
        eq(schema.socialAccounts.nameKey, input.nameKey),
        eq(schema.socialAccounts.code, input.code),
        isNull(schema.socialAccounts.confirmedAt),
      ),
    )
    .returning({ id: schema.socialAccounts.id });
  if (changed.length === 0) throw new ProfileError("That request has changed or is no longer waiting. Nothing was changed.");
}
