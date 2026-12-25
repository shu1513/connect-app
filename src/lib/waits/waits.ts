/**
 * "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): a customer marks hours of the week
 * on a host's page, and is told when a time opens inside them.
 *
 * - What is open is asked of the one rule for open times (bookings.ts, membership/book.ts). Nothing here
 *   decides that a time is open; this file only takes away the times this one person could not ask for.
 * - The helper looks every five minutes (`runWaitRound`). What is news is decided by rules.ts.
 * - He is told three ways in one database step: a message from the app with its email (`tell`), and a
 *   notification on his phones. The email waits for a postal address (rules.ts, `waitEmailsAddress`).
 *   The message and its email are written in HIS language, read with his own row (plans/171, part 5): the
 *   sentences are the areas "wait-email" and "wait-email-terms" (email-words.ts).
 * - Nothing is kept for him, and nothing here ever says who else waits or who got a time.
 * - The same hours also tell him when she is "Available now" inside them
 *   (plans/160-available-now-in-my-hours.md): a row on his home page and a notification on his phones, and
 *   nothing else. See the last part of this file.
 */
import { and, asc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { TimeWait } from "@/db/schema";
import { askNowRefusal, busyOf, instantOffer, offerOf, slotInput, takenAsHost, type Offer } from "@/lib/booking/bookings";
import { bookedSoon, isAvailableNow, takenNow } from "@/lib/booking/now-rules";
import { whyNoNewPayment } from "@/lib/disputes/paying";
import { LIMITS, takenUntil } from "@/lib/booking/rules";
import { isCalendarZone, openStarts, type Interval } from "@/lib/booking/slots";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { WAIT_HOURS } from "@/lib/home/wait-hours";
import { memberBookingView, memberOpenTimes } from "@/lib/membership/book";
import { appUrl, tell } from "@/lib/messages/messages";
import { queueConnectWrote, queueNotice } from "@/lib/notifications/phone-notices";
import { isUnsubscribeToken, unsubscribeTokenFor } from "@/lib/notifications/unsubscribe";
import { whyOwes } from "@/lib/payments/owing";
import { receiverLanguages, type ReceiverLanguages } from "@/lib/receiver-language";
import { hostForMemberByHandle } from "@/lib/membership/access";
import { tidyHandle } from "@/lib/profiles/handles";
import { publicProfile } from "@/lib/profiles/profiles";
import { identityState } from "@/lib/safety/identity";
import { mayStillAct } from "@/lib/safety/may-act";
import { switches } from "@/lib/safety/switches";
import { calendarEnd, insideMarks, lookAt, markedNow, markedUntil, NO_ADDRESS_YET, nowKey, nowNotSent, readWaitKey, WAIT, waitEmailsAddress, waitKey, waitMessage } from "./rules";
import { Refusal } from "@/lib/home/refusal";
import { WAIT_REFUSALS } from "./refusal-words";
import { words } from "@/words/areas";

const MINUTE = 60_000;
const waits = schema.timeWaits;

/** A refusal the person is shown as it is. */
export class WaitError<T extends string = string> extends Refusal<T> {}

/** A time that is open for one waiting person. `membersOnly`: only a member could book it. */
type OpenTime = { start: number; membersOnly: boolean };

/** What is the same for everyone who waits for one host, worked out once in a round. */
type HostLook = {
  /**
   * What she offers to everyone, or null: her page is hidden, she is paused, she has no hours, or as many requests
   * wait for her answer as a host may have (her page shows no time then). Nothing is open with her then, except for a member.
   */
  offer: Offer | null;
  /** What she is taken for. */
  taken: Interval[];
  /** The start times that already have as many waiting requests as one time may have. */
  fullStarts: Set<number>;
};

async function hostLookOf(hostId: string, now: Date): Promise<HostLook> {
  const waiting = await db
    .select({ startsAt: schema.bookings.startsAt, n: sql<number>`count(*)::int` })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.hostId, hostId), eq(schema.bookings.stage, "waiting")))
    .groupBy(schema.bookings.startsAt);
  const offer = waiting.reduce((sum, row) => sum + row.n, 0) >= LIMITS.perHost ? null : await offerOf(hostId);
  return { offer, taken: await takenAsHost(db, hostId, now), fullStarts: new Set(waiting.filter((row) => row.n >= LIMITS.perStart).map((row) => row.startsAt.getTime())) };
}

/** The call length a time is looked at with: the one he chose, or her shortest when she no longer offers it. */
function lengthFor(chosen: number, offered: readonly number[]): number | null {
  if (offered.length === 0) return null;
  return offered.includes(chosen) ? chosen : Math.min(...offered);
}

/**
 * The times that are open for this person right now and start inside an hour he marked. None when she cannot
 * be booked by him at all: what he knew of is then forgotten, and is news when she can be booked again.
 *
 * Null when it is he who is not to be told anything at this moment, and nothing about his wait is to change:
 * his account is paused, the two may not act with each other, he owes for a call, a request of his waits for
 * her answer, or she takes only people who passed the ID check and he has not. (Her own paused account is her
 * side: she cannot be booked, and nothing of hers is open.)
 */
async function openFor(wait: Pick<TimeWait, "customerId" | "hostId" | "hours" | "timeZone" | "lengthMinutes">, host: HostLook, now: Date): Promise<OpenTime[] | null> {
  if (!(await mayStillAct(wait.customerId, wait.hostId))) {
    const [her] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, wait.hostId));
    return her?.pausedAt ? [] : null;
  }
  if (await whyOwes(db, wait.customerId)) return null;
  const [asking] = await db
    .select({ id: schema.bookings.id })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.customerId, wait.customerId), eq(schema.bookings.hostId, wait.hostId), eq(schema.bookings.stage, "waiting")))
    .limit(1);
  if (asking) return null;
  const ordinary = host.offer && host.offer.takesRequests ? host.offer : null;
  // A member reaches her through his membership, also while her page is hidden.
  const member = await memberBookingView(wait.customerId, wait.hostId, now);
  const offered = ordinary ?? member?.offer;
  if (!offered) return [];
  if (offered.verifiedOnly && !(await identityState(wait.customerId)).passed) return null;
  // One length for both kinds of time: the one he chose, by what she offers. A member's times count only when
  // the time he has left covers that length (`memberOpenTimes` gives none otherwise), never a shorter call.
  const minutes = lengthFor(wait.lengthMinutes, offered.lengths);
  if (!minutes) return [];

  const found = new Map<number, OpenTime>();
  if (ordinary) {
    for (const start of openStarts(slotInput(ordinary, host.taken, minutes, now))) {
      if (!host.fullStarts.has(start.getTime())) found.set(start.getTime(), { start: start.getTime(), membersOnly: false });
    }
  }
  if (member) {
    for (const time of await memberOpenTimes(member, minutes, now)) {
      const start = time.startsAt.getTime();
      // A time he reaches only through his membership (her page is hidden, or it is full for everyone else) is a time
      // for members, whatever her hours call it: the apps show such a message only by their own rule for memberships.
      if (!found.has(start)) found.set(start, { start, membersOnly: true });
    }
  }
  // Not a time at which he has a call of his own, with the time kept free after it.
  const own = await busyOf(db, wait.customerId, now);
  const free = [...found.values()].filter((time) => !own.some((taken) => taken.start.getTime() < takenUntil(new Date(time.start + minutes * MINUTE)).getTime() && taken.end.getTime() > time.start));
  const inside = new Set(insideMarks(free.map((time) => time.start), wait.hours, wait.timeZone));
  return free.filter((time) => inside.has(time.start));
}

/** How far her calendar reaches for this person: a member's is hers as a member sees it. Null while she has no calendar to book from. */
async function calendarEndFor(wait: Pick<TimeWait, "customerId" | "hostId">, host: HostLook, now: Date): Promise<number | null> {
  const offer = host.offer ?? (await offerOf(wait.hostId, db, { forMember: true }));
  return offer ? calendarEnd(now, offer.timeZone, offer.horizonWeeks) : null;
}

// ---------------------------------------------------------------------------
// Asking, changing, stopping
// ---------------------------------------------------------------------------

/** The person's own wait with one host, or null. */
export async function waitOf(customerId: string, hostId: string): Promise<TimeWait | null> {
  const [row] = await db.select().from(waits).where(and(eq(waits.customerId, customerId), eq(waits.hostId, hostId)));
  return row ?? null;
}

/**
 * Saves the hours a person marked on a host's page, new or changed. Who waits comes from the login; which host,
 * from the page's handle, read as that person may read it (a hidden page opens for her members only).
 * Everything that matches at this moment counts as known: saving draws her page anew, so it is in front of him.
 *
 * `waitId`: he is changing the hours he asked for before. Only that row is changed, and if it is gone by now (he
 * booked a call with her, or stopped it in another tab) it stays gone. Returns whether anything was saved.
 */
export async function saveWait(input: { customerId: string; handle: string; marks: number[]; timeZone: string; lengthMinutes: number; now: Date; waitId?: string | null }): Promise<boolean> {
  const { customerId, now } = input;
  if ((await switches()).timeWaitsOff) throw new WaitError(WAIT_REFUSALS.notNow);
  if (!isCalendarZone(input.timeZone)) throw new WaitError(WAIT_REFUSALS.notNow);
  // Her page as this person may open it: open to everyone, or hidden and he is her member or invited (profiles/host-page.ts, `hostProfileFor`).
  const profile = (await publicProfile(input.handle)) ?? (await hostForMemberByHandle(customerId, input.handle));
  if (!profile || profile.userId === customerId) throw new WaitError(WAIT_REFUSALS.notNow);
  const hostId = profile.userId;
  // A block either way looks like a page that takes no calls: the same refusal as for anything else.
  if (!(await mayStillAct(customerId, hostId))) throw new WaitError(WAIT_REFUSALS.notNow);
  const host = await hostLookOf(hostId, now);
  const member = await memberBookingView(customerId, hostId, now);
  const offer = host.offer ?? member?.offer ?? (await offerOf(hostId));
  if (!offer) throw new WaitError(WAIT_REFUSALS.notNow);
  const lengthMinutes = lengthFor(input.lengthMinutes, offer.lengths);
  if (!lengthMinutes) throw new WaitError(WAIT_REFUSALS.notNow);
  const wait = { customerId, hostId, hours: input.marks, timeZone: input.timeZone, lengthMinutes };
  const knownStarts = ((await openFor(wait, host, now)) ?? []).map((time) => time.start);
  const lookedUntil = new Date(calendarEnd(now, offer.timeZone, offer.horizonWeeks));
  // A change keeps when he was last told: the 24 hours hold across it.
  const changed = { hours: wait.hours, timeZone: wait.timeZone, lengthMinutes, knownStarts, lookedUntil, updatedAt: now };
  return db.transaction(async (tx) => {
    // Both accounts are held, always in the same order: one save at a time for one person, so the limit holds, and
    // an account that is being closed at this moment (closing removes its waits) is closed before this looks.
    const people = await tx.select({ id: schema.user.id, closedAt: schema.user.closedAt }).from(schema.user).where(inArray(schema.user.id, [customerId, hostId])).orderBy(asc(schema.user.id)).for("update");
    if (people.length !== 2 || people.some((person) => person.closedAt)) throw new WaitError(WAIT_REFUSALS.notNow);
    if (input.waitId) {
      const kept = await tx.update(waits).set(changed).where(and(eq(waits.id, input.waitId), eq(waits.customerId, customerId), eq(waits.hostId, hostId))).returning({ id: waits.id });
      return kept.length > 0;
    }
    const mine = await tx.select({ hostId: waits.hostId }).from(waits).where(eq(waits.customerId, customerId));
    if (!mine.some((row) => row.hostId === hostId) && mine.length >= WAIT_HOURS.perPerson) throw new WaitError(WAIT_REFUSALS.tooMany, { limit: WAIT_HOURS.perPerson });
    await tx.insert(waits).values({ ...wait, knownStarts, lookedUntil, createdAt: now, updatedAt: now }).onConflictDoUpdate({ target: [waits.customerId, waits.hostId], set: changed });
    return true;
  });
}

/** Stops it: the row is deleted. Anyone may stop their own, also with a paused account. */
export async function stopWait(input: { customerId: string; hostId: string }): Promise<void> {
  await db.delete(waits).where(and(eq(waits.customerId, input.customerId), eq(waits.hostId, input.hostId)));
}

/** The link in an email stops it without signing in: the person's own secret, and the host's handle. False for an unknown secret. */
export async function stopWaitWithToken(token: string, handle: string): Promise<boolean> {
  if (!isUnsubscribeToken(token)) return false;
  const [person] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.unsubscribeToken, token));
  if (!person) return false;
  const [host] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.handle, tidyHandle(handle)));
  // An unknown host: there is nothing of his to stop, which is what he asked for.
  if (host) await stopWait({ customerId: person.id, hostId: host.userId });
  return true;
}

/**
 * The host's name for the button on the page behind that link: only for the person the secret belongs to, and only
 * a host he waits for. Null for everything else, so the page never says whether a handle is somebody's.
 */
export async function hostNameForStop(token: string, handle: string): Promise<string | null> {
  if (!isUnsubscribeToken(token)) return null;
  const [host] = await db
    .select({ displayName: schema.hostProfiles.displayName })
    .from(waits)
    .innerJoin(schema.user, eq(schema.user.id, waits.customerId))
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, waits.hostId))
    .where(and(eq(schema.user.unsubscribeToken, token), eq(schema.hostProfiles.handle, tidyHandle(handle))));
  return host?.displayName ?? null;
}

/** Everyone a person waits for, by name, for the short list on his own Following page. Also a host whose page he can no longer open. */
export async function waitsOf(customerId: string): Promise<Array<{ hostId: string; displayName: string; handle: string }>> {
  return db
    .select({ hostId: waits.hostId, displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle })
    .from(waits)
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, waits.hostId))
    .where(eq(waits.customerId, customerId))
    .orderBy(asc(schema.hostProfiles.displayName));
}

// ---------------------------------------------------------------------------
// The round
// ---------------------------------------------------------------------------

/** The address of the page that stops it from an email, and the one a mail program posts to. */
function stopAddresses(token: string, handle: string): { page: string; oneClick: string } {
  const query = `token=${token}&what=wait&host=${encodeURIComponent(handle)}`;
  return { page: `${appUrl()}/unsubscribe?${query}`, oneClick: `${appUrl()}/api/unsubscribe?${query}` };
}

/**
 * One look for one waiting person, and the message if there is news. Returns whether he was told.
 * `languages`: the round's look-up of the languages people are written to in.
 */
async function lookFor(wait: TimeWait, host: HostLook, now: Date, languages: ReceiverLanguages): Promise<boolean> {
  const [person] = await db
    .select({ id: schema.user.id, email: schema.user.email, closedAt: schema.user.closedAt, language: schema.user.language })
    .from(schema.user)
    .where(eq(schema.user.id, wait.customerId));
  // A closed account waits for nothing (closing removes the row; this is the second look).
  if (!person || person.closedAt) {
    await db.delete(waits).where(eq(waits.id, wait.id));
    return false;
  }
  const open = await openFor(wait, host, now);
  if (open === null) return false;
  // While she has no calendar to book from, how far it was looked at stays as it was.
  const end = (await calendarEndFor(wait, host, now)) ?? wait.lookedUntil.getTime();
  const looked = lookAt({ matching: open.map((time) => time.start), known: wait.knownStarts, lookedUntil: wait.lookedUntil.getTime(), calendarEnd: end, lengthMs: wait.lengthMinutes * MINUTE, toldAt: wait.toldAt?.getTime() ?? null, now: now.getTime() });
  const [profile] = looked.tell ? await db.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, wait.hostId)) : [];
  const token = looked.tell ? await unsubscribeTokenFor(wait.customerId) : "";
  // The message is for him: written in his language, asked before the step that writes it is opened.
  const language = looked.tell ? await languages.of(person) : ENGLISH;
  return db.transaction(async (tx) => {
    // His account's line first, then his wait: the order in which saving and deleting an account take the two.
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, wait.customerId)).for("key share");
    // Only as it was when it was looked at: marks he changed, or an ask he stopped, since then wait for the next round.
    const [mine] = await tx.select({ updatedAt: waits.updatedAt }).from(waits).where(eq(waits.id, wait.id)).for("update");
    if (!mine || mine.updatedAt.getTime() !== wait.updatedAt.getTime()) return false;
    if (!looked.tell || !profile) {
      await tx.update(waits).set({ knownStarts: looked.known, lookedUntil: new Date(looked.lookedUntil), updatedAt: now }).where(eq(waits.id, wait.id));
      return false;
    }
    // A block or a pause that came while this was being worked out: nothing is written, and the next round looks again.
    if (!(await mayStillAct(wait.customerId, wait.hostId, tx))) return false;
    // What the message names, which is what the look before sending asks about: the first three.
    const named = looked.news.slice(0, WAIT.namedTimes);
    const membersOnly = named.some((start) => open.find((time) => time.start === start)?.membersOnly);
    const key = waitKey(wait.id, now, membersOnly);
    const said = words(language, "wait-email");
    const message = waitMessage(profile.displayName, looked.news, wait.timeZone, { words: said, language });
    const stop = stopAddresses(token, profile.handle);
    const address = waitEmailsAddress();
    // No longer worth sending once the first time it names has begun.
    const worthUntil = new Date(Math.min(...looked.news));
    const told = await tell(tx, {
      to: { id: person.id, email: person.email },
      key,
      subject: message.subject,
      text: message.text,
      path: `/h/${profile.handle}`,
      emailExpiresAt: worthUntil,
      emailLinkWords: say(said.seeCalendar, { host: profile.displayName }, language),
      // The line with the postal address is written unchanged in every language: the look before sending reads it (`waitEmailProblem`).
      emailEnd: `${say(words(language, "wait-email-terms").stop, { host: profile.displayName }, language)}\n${stop.page}${address ? `\n\n${APP_NAME} · ${address}` : ""}`,
      emailHeaders: { "List-Unsubscribe": `<${stop.oneClick}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      // While there is no postal address no email is written at all: nothing that an older helper could send.
      noEmail: !address,
      language,
    });
    if (told) await queueConnectWrote(tx, { to: person.id, key, cause: "time_opened", aboutId: wait.id, expiresAt: worthUntil });
    await tx
      .update(waits)
      .set({ knownStarts: looked.known, lookedUntil: new Date(looked.lookedUntil), toldAt: now, toldStarts: named, toldMembersOnly: membersOnly, updatedAt: now })
      .where(eq(waits.id, wait.id));
    return told;
  });
}

/**
 * The helper's round: for each host somebody waits for, one look for each person waiting. `only` keeps a check
 * script's round to its own hosts. Returns how many people were told.
 */
export async function runWaitRound(now: Date, only?: { hostIds: string[] }): Promise<number> {
  const all = await switches();
  if (all.timeWaitsOff || all.requestsOff) return 0;
  const hosts = (await db.selectDistinct({ hostId: waits.hostId }).from(waits)).map((row) => row.hostId).filter((hostId) => !only || only.hostIds.includes(hostId));
  // One look-up of the languages for the whole round: the founder's list of open languages is read at most once.
  const languages = receiverLanguages();
  let told = 0;
  for (const hostId of hosts) {
    try {
      // The waiting people first, her calendar after: hours someone saves while this works are then newer than what
      // was read here, and are left for the next round.
      const waiting = await db.select().from(waits).where(eq(waits.hostId, hostId));
      const host = await hostLookOf(hostId, now);
      for (const wait of waiting) {
        try {
          if (await lookFor(wait, host, now, languages)) told++;
        } catch (error) {
          console.error(`[time waits] the look for one waiting person failed (${error instanceof Error ? error.name : "unknown error"}); will retry`);
        }
      }
    } catch (error) {
      console.error(`[time waits] the look at one host failed (${error instanceof Error ? error.name : "unknown error"}); will retry`);
    }
  }
  return told;
}

// ---------------------------------------------------------------------------
// The look before sending
// ---------------------------------------------------------------------------

/**
 * Whether a message that was written is still worth sending, at this very moment: it is the newest about this
 * wait, he still waits and may be told, and one of the times it names is still open for him. A message that
 * names a time only a member could book goes to a member only. ("The times it names": the first three, which are
 * the ones written out.) Returns why not, or null.
 */
async function stillWorthSaying(key: string, userId: string | null, now: Date, membershipsInApps = true): Promise<string | null> {
  const read = readWaitKey(key);
  if (!read) return "not a message about a time that opened";
  const [wait] = await db.select().from(waits).where(eq(waits.id, read.waitId));
  if (!wait || (userId !== null && wait.customerId !== userId)) return "they no longer wait for this host";
  if (wait.toldAt?.getTime() !== read.toldAt) return "a newer message was written since";
  if (wait.toldMembersOnly && !membershipsInApps) return "it names a time for members, and the apps show no memberships at the moment";
  const all = await switches();
  if (all.timeWaitsOff || all.requestsOff) return "telling of open times is switched off";
  const open = await openFor(wait, await hostLookOf(wait.hostId, now), now);
  if (!open) return "they are not to be told at the moment";
  if (!wait.toldStarts.some((start) => open.some((time) => time.start === start))) return "the times it names are no longer open";
  if (wait.toldMembersOnly && !(await memberBookingView(wait.customerId, wait.hostId, now))) return "it names a time for members, and they are no longer a member";
  return null;
}

/**
 * The look before the phone notification goes, and when it is touched (phone-notices.ts, `stillSo`).
 * `membershipsInApps`: a time for members only is said on a phone only while memberships are fully on for the apps.
 */
export async function waitNoticeStillSo(key: string, userId: string, now: Date, membershipsInApps = true): Promise<boolean> {
  return (await stillWorthSaying(key, userId, now, membershipsInApps)) === null;
}

/** The host's handle for a touched notification: it leads to her page. Null once the wait is gone. */
export async function hostHandleOfWait(waitId: string): Promise<string | null> {
  const [row] = await db.select({ handle: schema.hostProfiles.handle }).from(waits).innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, waits.hostId)).where(eq(waits.id, waitId));
  return row?.handle ?? null;
}

/**
 * The last look before the email is sent (delivery.ts, `noLongerWanted`). `undefined` for an email that is not
 * one of these; otherwise why it must not be sent, or null. While there is no postal address it is never sent:
 * its words stay as the message inside the app. An email written before the address was set does not carry it,
 * and is not sent either.
 */
export async function waitEmailProblem(email: { dedupeKey: string | null; to: string; body: string }, at: Date): Promise<string | null | undefined> {
  const key = email.dedupeKey ?? "";
  const read = readWaitKey(key);
  if (!read) return undefined;
  const address = waitEmailsAddress();
  if (!address || !email.body.includes(address)) return NO_ADDRESS_YET;
  const problem = await stillWorthSaying(key, null, at);
  if (problem) return problem;
  // Only ever to his address as it is now.
  const [person] = await db.select({ email: schema.user.email }).from(waits).innerJoin(schema.user, eq(schema.user.id, waits.customerId)).where(eq(waits.id, read.waitId));
  return person && person.email.trim().toLowerCase() === email.to.trim().toLowerCase() ? null : "their address has changed";
}

// ---------------------------------------------------------------------------
// "She is available now", inside the hours he marked (plans/160-available-now-in-my-hours.md)
// ---------------------------------------------------------------------------

/** What a host offers for a call right now (bookings.ts, `instantOffer`): the one rule her page and the Following list ask. */
type NowOffer = NonNullable<Awaited<ReturnType<typeof instantOffer>>>;

/** The kind of the phone notification, as phone-words.ts names it. */
const NOW_KIND = "host_available";

/**
 * Rule 2, for one waiting person and a host who is offered as available now: this moment is inside an hour he
 * marked, and "Call now" on her page would be there for him and would not refuse him. The looks of "Tell me when
 * a time opens" at the person (`openFor`), and the ones a request for a call now makes of him (bookings.ts).
 * Nothing here is told to anybody: "no" only means no row and no notification.
 */
async function mayCallNow(wait: Pick<TimeWait, "customerId" | "hostId" | "hours" | "timeZone">, open: NowOffer, now: Date): Promise<boolean> {
  if (!markedNow(wait.hours, wait.timeZone, now)) return false;
  if (!(await mayStillAct(wait.customerId, wait.hostId))) return false;
  if (await whyOwes(db, wait.customerId)) return false;
  // A request of his already waits for her answer, for a call now or for a booked time.
  const [asking] = await db
    .select({ id: schema.bookings.id })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.customerId, wait.customerId), eq(schema.bookings.hostId, wait.hostId), eq(schema.bookings.stage, "waiting")))
    .limit(1);
  if (asking) return false;
  // A call that is paid for: not for someone who may make no new payment (a bank dispute of his is open). A call
  // that is not, or a host who takes only people with a passed ID check: his own check must have passed.
  if (open.payAfter && (await whyNoNewPayment(db, wait.customerId))) return false;
  if ((!open.payAfter || open.offer.verifiedOnly) && !(await identityState(wait.customerId)).passed) return false;
  // He must be free himself: nothing of his own running, nothing starting in the next minutes.
  const own = await busyOf(db, wait.customerId, now);
  if (takenNow(own, now) || bookedSoon(own, now)) return false;
  // Another request of his for a call now waits somewhere, or she just said no to him or did not answer him.
  return (await askNowRefusal(db, { customerId: wait.customerId, hostId: wait.hostId }, now)) === null;
}

/**
 * The row on a person's home page: the hosts he asked to be told about who are available now, inside an hour he
 * marked, and whom he could call at this moment. By name. Drawn from what is true now and never counted: it comes
 * and goes with her switch (rule 5). Only hosts whose calendar says "available" are asked the whole question.
 */
export async function availableNowFor(customerId: string, now: Date): Promise<Array<{ hostId: string; name: string; handle: string; /** Whether the row gets its "×": there is a stretch of hers to remember. */ canHide: boolean }>> {
  const all = await switches();
  if (all.timeWaitsOff || all.requestsOff) return [];
  const mine = await db
    .select({ wait: waits, name: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle, availableUntil: schema.hostCalendars.availableUntil, availableSeenAt: schema.hostCalendars.availableSeenAt, availablePeriod: schema.hostCalendars.availablePeriod })
    .from(waits)
    .innerJoin(schema.hostCalendars, eq(schema.hostCalendars.userId, waits.hostId))
    .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, waits.hostId))
    .where(and(eq(waits.customerId, customerId), gt(schema.hostCalendars.availableUntil, now)));
  const found: Array<{ hostId: string; name: string; handle: string; canHide: boolean }> = [];
  for (const row of mine) {
    // Only for a host whose page said "still here" a moment ago is the whole question asked: a home page is read every minute.
    if (!markedNow(row.wait.hours, row.wait.timeZone, now) || !isAvailableNow(row, now)) continue;
    // He put this stretch's row away with its "×" (rule 5). When she switches on again it is another stretch.
    if (row.wait.nowHiddenPeriod !== null && row.wait.nowHiddenPeriod === row.availablePeriod) continue;
    const open = await instantOffer(row.wait.hostId, now);
    if (open && (await mayCallNow(row.wait, open, now))) found.push({ hostId: row.wait.hostId, name: row.name, handle: row.handle, canHide: row.availablePeriod !== null });
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * "×" on the row "Maya Chen is available now" (rule 5; the founder, 24 December 2026): he puts the row away for the
 * stretch she is in now. Only the row: his hours stay, and so do his notifications. It is back by itself when she
 * switches on again. By her handle as her page's address has it; whose row, from the login. Says whether a row was
 * put away: nothing for a host he marked no hours for, or one who is not switched on. She is told nothing.
 */
export async function hideAvailableNow(customerId: string, handle: string): Promise<boolean> {
  const [host] = await db
    .select({ userId: schema.hostProfiles.userId, period: schema.hostCalendars.availablePeriod })
    .from(schema.hostProfiles)
    .innerJoin(schema.hostCalendars, eq(schema.hostCalendars.userId, schema.hostProfiles.userId))
    .where(eq(schema.hostProfiles.handle, handle));
  if (!host?.period) return false;
  const hidden = await db
    .update(waits)
    .set({ nowHiddenPeriod: host.period })
    .where(and(eq(waits.customerId, customerId), eq(waits.hostId, host.userId)))
    .returning({ id: waits.id });
  return hidden.length > 0;
}

/**
 * One look for one waiting person at a host who is available now: the notification is written, or not. Not for
 * someone with no phone signed in (the row is what he has); not when one about this host reached him, or is on
 * its way, in the last 24 hours or in this very stretch. One that was dropped before it went (she switched off
 * inside the minute, he was in a call just then, his hour ended) does not count, and is written again once it is
 * true again: at most three times in one stretch, so nothing can be written minute after minute.
 */
async function tellNow(wait: TimeWait, open: NowOffer, period: string, now: Date): Promise<boolean> {
  const until = markedUntil(wait.hours, wait.timeZone, now);
  if (until === null) return false;
  const [phone] = await db.select({ id: schema.appPhones.id }).from(schema.appPhones).where(and(eq(schema.appPhones.userId, wait.customerId), isNull(schema.appPhones.endedAt))).limit(1);
  if (!phone) return false;
  const earlier = await db
    .select({ status: schema.phoneNotices.status, eventKey: schema.phoneNotices.eventKey, variant: schema.phoneNotices.variant })
    .from(schema.phoneNotices)
    .where(
      and(
        eq(schema.phoneNotices.userId, wait.customerId),
        eq(schema.phoneNotices.kind, NOW_KIND),
        eq(schema.phoneNotices.aboutId, wait.hostId),
        // The ones of the last 24 hours, and the ones for this very stretch however old they are.
        or(gt(schema.phoneNotices.createdAt, new Date(now.getTime() - WAIT.nowEveryMs)), eq(schema.phoneNotices.variant, period)),
      ),
    );
  if (earlier.some((notice) => !nowNotSent(notice.status))) return false;
  // The tries of this stretch so far, all dropped unsent (a person with two phones has two rows for one try).
  const tries = new Set(earlier.filter((notice) => notice.variant === period).map((notice) => notice.eventKey)).size;
  if (tries >= WAIT.nowTries) return false;
  const key = nowKey(wait.hostId, period, tries);
  if (!(await mayCallNow(wait, open, now))) return false;
  return db.transaction(async (tx) => {
    // He still waits for her (he may have stopped it, or booked a call, while this was worked out), and no block or
    // pause has come since.
    const [mine] = await tx.select({ id: waits.id }).from(waits).where(eq(waits.id, wait.id)).for("key share");
    if (!mine || !(await mayStillAct(wait.customerId, wait.hostId, tx))) return false;
    // Held for a minute from the moment it is written (a slow round must not eat the minute up) and looked at again
    // before it goes (`nowNoticeStillSo`); not worth sending once his hours end, so not written when they end first.
    const notBefore = Math.max(now.getTime(), Date.now()) + WAIT.nowHoldMs;
    if (until <= notBefore) return false;
    await queueNotice(tx, { to: wait.customerId, kind: NOW_KIND, key, aboutId: wait.hostId, variant: period, notBefore: new Date(notBefore), expiresAt: new Date(until) });
    return true;
  });
}

/**
 * The helper's round, every minute: for each host who is available now and has somebody waiting, one look for
 * each of those people. Few hosts are available at a time, so the round is small. Only a phone notification is
 * written here, so nothing is done while the apps show no "Available now". `only` keeps a check script's round to
 * its own hosts. Returns how many people a notification was written for.
 */
export async function runNowRound(now: Date, only?: { hostIds: string[] }): Promise<number> {
  const all = await switches();
  if (all.timeWaitsOff || all.requestsOff || !all.appAvailableNow) return 0;
  const waiting = await db
    .select({ wait: waits, availableUntil: schema.hostCalendars.availableUntil, availableSeenAt: schema.hostCalendars.availableSeenAt })
    .from(waits)
    .innerJoin(schema.hostCalendars, eq(schema.hostCalendars.userId, waits.hostId))
    .where(gt(schema.hostCalendars.availableUntil, now));
  const byHost = new Map<string, TimeWait[]>();
  for (const { wait, ...calendar } of waiting) {
    if (only && !only.hostIds.includes(wait.hostId)) continue;
    if (!markedNow(wait.hours, wait.timeZone, now) || !isAvailableNow(calendar, now)) continue;
    byHost.set(wait.hostId, [...(byHost.get(wait.hostId) ?? []), wait]);
  }
  let told = 0;
  for (const [hostId, people] of byHost) {
    try {
      const open = await instantOffer(hostId, now);
      // No stretch to name: nothing to key a notification by (a host who is available always has one).
      if (!open || !open.period) continue;
      for (const wait of people) {
        try {
          if (await tellNow(wait, open, open.period, now)) told++;
        } catch (error) {
          console.error(`[available now] the look for one waiting person failed (${error instanceof Error ? error.name : "unknown error"}); will retry`);
        }
      }
    } catch (error) {
      console.error(`[available now] the look at one host failed (${error instanceof Error ? error.name : "unknown error"}); will retry`);
    }
  }
  return told;
}

/**
 * The look before the notification goes (phone-notices.ts, `stillSo`): he still waits for her, this moment is
 * still inside his hours, she is still offered as available now in the very stretch it was written for, and he
 * could still call her. A host who switched on and off again inside the minute it was held tells nobody.
 */
export async function nowNoticeStillSo(userId: string, hostId: string, period: string | null, now: Date): Promise<boolean> {
  const all = await switches();
  if (all.timeWaitsOff || all.requestsOff || !all.appAvailableNow || !period) return false;
  const wait = await waitOf(userId, hostId);
  if (!wait) return false;
  const open = await instantOffer(hostId, now);
  return open !== null && open.period === period && (await mayCallNow(wait, open, now));
}

/**
 * Where a touched notification leads: her page, as it is then. Also once she has switched off, or he has booked
 * and no longer waits: a notification that was delivered must still open, the way a touched "new message" does.
 * Null when the two may no longer act with each other, or her page is no longer open to everyone.
 */
export async function hostHandleForNow(userId: string, hostId: string): Promise<string | null> {
  if (!(await mayStillAct(userId, hostId))) return null;
  const [row] = await db
    .select({ handle: schema.hostProfiles.handle })
    .from(schema.hostProfiles)
    .innerJoin(schema.user, eq(schema.user.id, schema.hostProfiles.userId))
    .where(and(eq(schema.hostProfiles.userId, hostId), eq(schema.hostProfiles.status, "approved"), eq(schema.hostProfiles.hidden, false), isNull(schema.user.closedAt)));
  return row?.handle ?? null;
}
