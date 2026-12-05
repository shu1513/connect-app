/**
 * A person deletes their own account (plans/45-phone-apps/19-deleting-your-account.md): what the
 * screen before the press reads, and the press itself. The website's page and the phone app's door
 * both use these two functions, and only ever for the person the server itself read as signed in.
 *
 * Deleting is the founder's closing (closing.ts), done by the person themselves, with one more
 * mark that never comes off. Everything the closing does is used as it is: coming calls are
 * cancelled at no charge, memberships end, and the helper finishes what a stop halfway left over.
 * Settling money afterwards is part 19b, and removing the person's details is part 19c.
 */
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, gt, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { shownName } from "@/lib/app-door/host-membership";
import { totalsOf } from "@/lib/app-door/earnings-shown";
import { auth } from "@/lib/auth";
import type { Part } from "@/lib/booking/book-words";
import { membershipsOf } from "@/lib/membership/access";
import { gatherMembership } from "@/lib/membership/member-page";
import { MEMBER_WORDS } from "@/lib/membership/member-words";
import { unsentEarnings } from "@/lib/payments/collect";
import { everyPlaceReady } from "@/lib/payments/collect-preview";
import { switches } from "@/lib/safety/switches";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { closeAccount } from "./closing";
import { DELETE_WORDS as W } from "./delete-words";
import { ownPhotoState } from "./photo";
import { ProfileError } from "./profiles";

export type WhatDeletingDoes = {
  /** A call of theirs is under way: deleting puts them out of it. */
  inCall: boolean;
  /** Their calls that have not started, as host and as customer, the soonest first: each is cancelled at no charge. */
  calls: Array<{ otherName: string; startsAt: Date }>;
  /** How many requests wait, asked by them or of them: each is ended. */
  waitingRequests: number;
  /** Their own memberships as a member, which end. */
  memberships: Array<{ id: string; hostName: string }>;
  /**
   * "Cancel within 14 days", for each of their own memberships that has something to say about it: the
   * membership's own words, the sentence that follows them here, and the membership's number where its page is
   * the way on (null where only writing to Connect helps).
   */
  fourteen: Array<{ words: Part[]; then: string; membershipId: string | null }>;
  /** Only for someone with a host profile: how many members she has, her two totals of earnings not yet collected, and whether her payout account is ready as last recorded. */
  host: { members: number; readyCents: number; waitingCents: number; payoutReady: boolean } | null;
  /** They have a photo that will be deleted (one that Connect removed and locked is kept). */
  photo: boolean;
};

/** Reads what deleting this account would do, as things stand. Writes nothing. */
export async function whatDeletingDoes(userId: string, now: Date = new Date()): Promise<WhatDeletingDoes> {
  const { calls, bookings, memberships, hostProfiles, user } = schema;
  // The calls a closing ends: not cancelled, not over. (One ended with "End call now" before its start is over already.)
  const open = await db
    .select({ hostId: calls.hostId, customerId: calls.customerId, startsAt: calls.startsAt })
    .from(calls)
    .where(and(or(eq(calls.hostId, userId), eq(calls.customerId, userId)), isNull(calls.cancelledAt), isNull(calls.closedAt), isNull(calls.safetyEndedAt), gt(calls.endsAt, now)))
    .orderBy(asc(calls.startsAt));
  const ahead = open.filter((call) => call.startsAt > now);
  // The other person of each call: a host by the name on her page, a customer by their own name. Neither is ever
  // shown when it reads as an email address (a host can type her address as her name, too): then it is "your host".
  const hostIds = [...new Set(ahead.filter((call) => call.customerId === userId).map((call) => call.hostId))];
  const customerIds = [...new Set(ahead.filter((call) => call.hostId === userId).map((call) => call.customerId))];
  const [hostNames, customerNames, [waiting], [profile], photo] = await Promise.all([
    hostIds.length > 0 ? db.select({ id: hostProfiles.userId, name: hostProfiles.displayName }).from(hostProfiles).where(inArray(hostProfiles.userId, hostIds)) : [],
    customerIds.length > 0 ? db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, customerIds)) : [],
    db.select({ n: count() }).from(bookings).where(and(or(eq(bookings.hostId, userId), eq(bookings.customerId, userId)), eq(bookings.stage, "waiting"))),
    db.select({ userId: hostProfiles.userId }).from(hostProfiles).where(eq(hostProfiles.userId, userId)),
    ownPhotoState(userId),
  ]);
  const hostName = new Map(hostNames.map((row) => [row.id, shownName(row.name)]));
  const customerName = new Map(customerNames.map((row) => [row.id, shownName(row.name)]));

  // Their own memberships in which they are, or were, a member and that have not ended: these end with the account.
  const own: WhatDeletingDoes["memberships"] = [];
  const fourteen: WhatDeletingDoes["fourteen"] = [];
  for (const membership of (await membershipsOf(userId)).filter((one) => one.since !== null && one.status !== "ended")) {
    // The membership as its own page reads it: the host's name, and what that page says about the 14 days.
    const page = await gatherMembership(userId, membership.id, now);
    if (!page) continue;
    const hostShown = shownName(page.hostName) ?? MEMBER_WORDS.yourHost;
    own.push({ id: membership.id, hostName: hostShown });
    const about = page.fourteen;
    if (about?.asked && about.blockedBy) {
      // A request on record that a rule stops for now: the page's own sentence, and where to write.
      fourteen.push({ words: [MEMBER_WORDS.fourteenBlocked(about.asked, about.blockedBy)], then: W.fourteenStopped(SUPPORT_EMAIL), membershipId: null });
    } else if (about?.lastDay && page.running) {
      // The button is open: nothing on record yet, or a request the helper is finishing. The page's own words, whole;
      // only "here" becomes "on the membership's page", since this screen has no such button.
      fourteen.push({
        words: [`${MEMBER_WORDS.fourteenFor(about.lastDay, about.asked, W.fourteenPlace)} `, ...MEMBER_WORDS.fourteenWhat(hostShown, page.running.held)],
        then: about.asked ? W.fourteenFinishing : W.fourteenOpen,
        membershipId: membership.id,
      });
    }
  }

  let host: WhatDeletingDoes["host"] = null;
  if (profile) {
    const [[members], earnings, [payout]] = await Promise.all([
      db.select({ n: count() }).from(memberships).where(and(eq(memberships.hostId, userId), ne(memberships.status, "ended"), isNotNull(memberships.since))),
      // Of each share only the amount, added into the two totals her earnings screen shows.
      unsentEarnings(now, userId),
      // As last recorded (Stripe is not asked for a screen that only reads): what is left can only be sent to an account that is ready.
      db.select({ accountId: schema.hostSettings.stripeAccountId, ready: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, userId)),
    ]);
    // (By where each amount is, plan 83, part 3, piece 3b: a host who moved between the 33 countries and the six has
    // money in two places, and each must have an account that is ready.)
    host = { members: members?.n ?? 0, ...totalsOf(earnings), payoutReady: await everyPlaceReady(userId, earnings, Boolean(payout?.accountId && payout.ready)) };
  }

  return {
    inCall: open.some((call) => call.startsAt <= now),
    calls: ahead.map((call) => ({ otherName: (call.hostId === userId ? customerName.get(call.customerId) : hostName.get(call.hostId)) ?? (call.hostId === userId ? "your customer" : MEMBER_WORDS.yourHost), startsAt: call.startsAt })),
    waitingRequests: waiting?.n ?? 0,
    memberships: own,
    fourteen,
    host,
    // Their current photo goes, also when Connect keeps an older one of theirs locked for a report.
    photo: Boolean(photo.photo),
  };
}

/** What happens now, sentence by sentence and in order, only where it applies. (The earnings sentence is not among them: it has a button of its own.) */
export function happensNow(what: WhatDeletingDoes): Part[][] {
  return [
    ...(what.inCall ? [[W.inCall]] : []),
    ...what.calls.map((call) => W.call(call.otherName, call.startsAt)),
    ...(what.waitingRequests > 0 ? [[W.requests(what.waitingRequests)]] : []),
    ...what.memberships.map((membership) => [W.membership(membership.hostName)]),
    ...(what.host ? [[what.host.members > 0 ? `${W.hostPage} ${W.members(what.host.members)}` : W.hostPage]] : []),
    ...(what.photo ? [[W.photo]] : []),
    [W.signedOut],
  ];
}

/** The earnings sentence for a host with something not yet collected, or null. `money` writes an amount out ("$12.38"). */
export function earningsSentence(what: WhatDeletingDoes, money: (cents: number) => string): string | null {
  return what.host && what.host.readyCents + what.host.waitingCents > 0 ? W.earnings(money(what.host.readyCents), money(what.host.waitingCents), what.host.payoutReady) : null;
}

/** The sentences for everyone, and after them, for every host alike, how she can still object to a take-back afterwards. */
export function generalSentences(what: WhatDeletingDoes): string[] {
  return [...W.general, ...(what.host ? [W.objectLater(SUPPORT_EMAIL)] : [])];
}

/** Whether the account has a password of its own (one made with Google has none, until "Forgot password" sets one). */
export async function hasPassword(userId: string): Promise<boolean> {
  return (await passwordHashOf(userId)) !== null;
}

async function passwordHashOf(userId: string): Promise<string | null> {
  const [credential] = await db.select({ password: schema.account.password }).from(schema.account).where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, "credential")));
  return credential?.password ?? null;
}

/** How many wrong tries (a wrong password, a wrong code) an account has in an hour before the press is refused for the rest of that hour. */
export const WRONG_TRIES = 5;
const HOUR_MS = 3_600_000;
/** The key of an account's tries in the login library's own counter table, which the daily tidying already clears. */
export const triesKey = (userId: string) => `delete-account:${userId}`;

/**
 * Counts one try before anything is checked, so that many presses at the same moment cannot each
 * get a guess in. The hour runs from the first try; a try after it starts a new hour. A right
 * press takes its own try back (below).
 */
async function countTry(userId: string, now: Date): Promise<number> {
  const { rateLimit } = schema;
  const inTheHour = sql`${rateLimit.lastRequest} > ${now.getTime() - HOUR_MS}`;
  const [row] = await db
    .insert(rateLimit)
    .values({ id: randomUUID(), key: triesKey(userId), count: 1, lastRequest: now.getTime() })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: { count: sql`case when ${inTheHour} then ${rateLimit.count} + 1 else 1 end`, lastRequest: sql`case when ${inTheHour} then ${rateLimit.lastRequest} else ${now.getTime()} end` },
    })
    .returning({ count: rateLimit.count });
  return row?.count ?? WRONG_TRIES + 1;
}

/** The code from the person's authenticator app, checked by the login library's own check for someone who is signed in. */
async function codeIsRight(userId: string, signIn: Headers, code: string): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) return false;
  try {
    const checked = await auth.api.verifyTOTP({ headers: signIn, body: { code } });
    // The sign-in handed over must be this very person's: a code is only ever checked for them.
    return checked.user.id === userId;
  } catch {
    return false;
  }
}

/**
 * The press. `userId` is the person the server read as signed in, and `signIn` is that same
 * sign-in as the login library reads it (a cookie header); nothing the person sent says whose
 * account this is. In this order: the founder's switch; the tick; the limit of wrong tries; the
 * password, by the login library's own check; the code, for an account with a second step; then
 * the closing, with the owner's mark. An admin's account is refused by the closing itself.
 *
 * Answers that it is done, or the sentence for why nothing was deleted.
 */
export async function deleteOwnAccount(input: { userId: string; signIn: Headers; ticked: boolean; password: string; code: string; now?: Date }): Promise<{ done: true } | { refused: string }> {
  const now = input.now ?? new Date();
  if (!(await switches()).accountDeletion) return { refused: W.off };
  if (!input.ticked) return { refused: W.noTick };
  const hash = await passwordHashOf(input.userId);
  if (hash === null) return { refused: W.noPassword };
  if ((await countTry(input.userId, now)) > WRONG_TRIES) return { refused: W.tooManyTries };
  if (!input.password || !(await (await auth.$context).password.verify({ hash, password: input.password }))) return { refused: W.wrongPassword };
  const [person] = await db.select({ secondStep: schema.user.twoFactorEnabled }).from(schema.user).where(eq(schema.user.id, input.userId));
  if (!person) return { refused: W.failed };
  if (person.secondStep && !(await codeIsRight(input.userId, input.signIn, input.code.replace(/\s/g, "")))) return { refused: W.wrongCode };
  // A right press is not a wrong try.
  await db.delete(schema.rateLimit).where(eq(schema.rateLimit.key, triesKey(input.userId)));
  try {
    // The account is locked in one database step; what that step leaves over, the helper finishes (closing.ts).
    await closeAccount({ userId: input.userId, by: input.userId, byOwner: true });
  } catch (error) {
    // The lock is one database step. Once it is made the account is deleted, whatever failed after it (the
    // helper finishes that), and the person must not read "nothing was deleted". That holds for a second press
    // at the same moment too: the first one made the lock, and this one finds the account closed already.
    const [locked] = await db.select({ at: schema.user.deletedByOwnerAt }).from(schema.user).where(eq(schema.user.id, input.userId));
    if (!locked?.at) {
      if (error instanceof ProfileError) return { refused: error.message };
      throw error;
    }
    if (error instanceof ProfileError) return { done: true };
    console.error("[accounts] an account was deleted, and a step after the lock failed; the helper finishes it", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "error");
  }
  return { done: true };
}
