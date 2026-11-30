/**
 * A time a host keeps for one person (plans/56-a-time-for-one-person.md): keeping one, removing
 * one, and the two lists (the host's own, and what the person finds on the host's page).
 *
 * What a kept time holds of the host's time, and the one rule for "can it be booked right now",
 * are in bookings.ts, beside everything else that says what others may ask of a host
 * (`takenAsHost`, `keptTimeToBook`). Booking one is an ordinary request (`askForCall`).
 */
import { and, eq, gt, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { KeptTime } from "@/db/schema";
import { tell } from "@/lib/messages/messages";
import { queueConnectWrote } from "@/lib/notifications/phone-notices";
import { contactsOf } from "@/lib/people/contacts";
import { mayActWith, mayStillAct } from "@/lib/safety/may-act";
import { keptTimeToBook, lockCalendars, offerOf, openKeptTimesOf, takenAsHost, type Offer } from "./bookings";
import { CalendarError } from "./calendar";
import { whenFor } from "./emails";
import { KEPT_WORDS } from "./kept-words";
import { isUuid, KEPT, keptBookableUntil, keptLeadHours, keptStartBookable, touches } from "./rules";

const DAY = 24 * 3_600_000;

/**
 * The people a host can keep a time for (decision 2): those who were her customer in a call that
 * happened, as her "People you have talked to" page has them (never a closed account or a
 * blocked person), and only while the two may act with each other. Most recent call first.
 */
export async function peopleToKeepFor(hostId: string, now: Date): Promise<Array<{ userId: string; name: string }>> {
  const customers = (await contactsOf(hostId, now)).filter((contact) => contact.wasMyCustomer && contact.userId !== hostId);
  const may = await mayActWith(
    hostId,
    customers.map((contact) => contact.userId),
  );
  return customers.filter((contact) => may.has(contact.userId)).map(({ userId, name }) => ({ userId, name }));
}

/**
 * A host keeps a time for one person (decisions 1 to 4), and the person is told once (decision 6).
 * Everything is checked with both calendars locked, the locks a request and a block take: nothing
 * about what she is taken for, or about the two of them, can change between the look and the
 * writing. Her weekly hours and her time off do not limit it: she chose the time herself.
 *
 * `startsAt` is an exact moment; a page reads what the host typed in her calendar's time zone
 * first (`momentIn`). A refusal is a CalendarError, with a sentence for the host.
 */
/**
 * The section's words on a host's calendar page, with how far ahead a kept time must start for her (it depends on
 * her price and her cancelling rule). Without the second sentence for a host who cannot be booked yet.
 */
export async function keptIntroWords(hostId: string): Promise<string> {
  const offer = await offerOf(hostId);
  if (!offer) return KEPT_WORDS.words;
  const terms = { paid: offer.pricePer15Cents > 0, freeCancelMinutes: offer.freeCancelMinutes };
  return `${KEPT_WORDS.words} ${KEPT_WORDS.soonest(keptLeadHours(terms), terms.paid)}`;
}

export async function keepTime(input: { hostId: string; customerId: string; startsAt: Date | null; lengthMinutes: number; now: Date }): Promise<KeptTime> {
  const { hostId, customerId, startsAt, lengthMinutes, now } = input;
  if (customerId === hostId) throw new CalendarError(KEPT_WORDS.notYourself);
  const person = (await peopleToKeepFor(hostId, now)).find((one) => one.userId === customerId);
  if (!person) throw new CalendarError(KEPT_WORDS.notThisPerson);
  if (!startsAt || Number.isNaN(startsAt.getTime())) throw new CalendarError(KEPT_WORDS.noStart);

  return db.transaction(async (tx) => {
    await lockCalendars(tx, [hostId, customerId]);
    // Asked again now that the locks are held: a block between the two may have come a moment ago.
    if (!(await mayStillAct(hostId, customerId, tx))) throw new CalendarError(KEPT_WORDS.notThisPerson);
    const offer = await offerOf(hostId, tx);
    if (!offer || !offer.canTakePaid) throw new CalendarError(KEPT_WORDS.cannotBeBooked);
    if (!offer.lengths.includes(lengthMinutes)) throw new CalendarError(KEPT_WORDS.notALength);
    // Far enough ahead that it can still be booked (the same rule the booking itself is held to), and not too far.
    const terms = { paid: offer.pricePer15Cents > 0, freeCancelMinutes: offer.freeCancelMinutes };
    if (!keptStartBookable({ ...terms, startsAt, now })) throw new CalendarError(KEPT_WORDS.tooSoon(keptLeadHours(terms), terms.paid));
    if (startsAt.getTime() > now.getTime() + KEPT.daysAhead * DAY) throw new CalendarError(KEPT_WORDS.tooFar);
    // She is not taken then: nothing on her list of taken times (her other kept times are on it) touches the call and the break after it.
    const until = new Date(startsAt.getTime() + (lengthMinutes + offer.breakMinutes) * 60_000);
    if ((await takenAsHost(tx, hostId, now)).some((taken) => touches(taken, startsAt, until))) throw new CalendarError(KEPT_WORDS.taken);
    const open = await openKeptTimesOf(tx, hostId, now);
    if (open.length >= KEPT.perHost) throw new CalendarError(KEPT_WORDS.tooMany);
    if (open.filter((kept) => kept.customerId === customerId).length >= KEPT.perPerson) throw new CalendarError(KEPT_WORDS.tooManyForOne(person.name));

    const [kept] = await tx.insert(schema.keptTimes).values({ hostId, customerId, startsAt, lengthMinutes }).returning();
    const [to] = await tx.select({ id: schema.user.id, email: schema.user.email, timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, customerId));
    const told = await tell(tx, {
      to,
      key: `kept-time:${kept.id}:kept`,
      subject: KEPT_WORDS.keptSubject(offer.displayName),
      text: KEPT_WORDS.keptText(offer.displayName, whenFor(to, startsAt), lengthMinutes),
      path: keptTimePath(offer.handle, kept.id),
      // Not sent once the time can no longer be booked by the clock: an email that arrived then would offer nothing.
      emailExpiresAt: keptBookableUntil({ ...terms, startsAt }),
    });
    // And on the person's phone (plans/45-phone-apps/15b, decision 7): "Connect has written to you", which leads to the kept time.
    if (told) await queueConnectWrote(tx, { to: customerId, key: `kept-time:${kept.id}:kept`, cause: "kept", aboutId: kept.id, expiresAt: keptBookableUntil({ ...terms, startsAt }) });
    return kept;
  });
}

/** The address at which the person books a kept time. It carries the kept time's id and nothing else that counts (decision 7). */
export function keptTimePath(handle: string, keptTimeId: string): string {
  return `/h/${handle}/book?kept=${keptTimeId}`;
}

/**
 * The host removes a kept time that is still open (decision 10). The person is told once, unless
 * the two may no longer act with each other (a block, a pause, a closed account): then nothing
 * is sent. A kept time that was booked, or removed before, or whose start has passed, is not open
 * and cannot be removed: she is told so.
 */
export async function removeKeptTime(input: { hostId: string; keptTimeId: string; now: Date }): Promise<void> {
  const { hostId, now } = input;
  const [seen] = isUuid(input.keptTimeId)
    ? await db
        .select()
        .from(schema.keptTimes)
        .where(and(eq(schema.keptTimes.id, input.keptTimeId), eq(schema.keptTimes.hostId, hostId)))
    : [];
  if (!seen) throw new CalendarError(KEPT_WORDS.notThere);
  await db.transaction(async (tx) => {
    // The locks the booking of it holds: a kept time is either booked or removed, never both.
    await lockCalendars(tx, [hostId, seen.customerId]);
    const [removed] = await tx
      .update(schema.keptTimes)
      .set({ endedAt: now, endedHow: "removed" })
      .where(and(eq(schema.keptTimes.id, seen.id), isNull(schema.keptTimes.endedAt), gt(schema.keptTimes.startsAt, now)))
      .returning();
    if (!removed) throw new CalendarError(KEPT_WORDS.notThere);
    if (!(await mayStillAct(hostId, removed.customerId, tx))) return;
    const [to] = await tx.select({ id: schema.user.id, email: schema.user.email, timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, removed.customerId));
    const [host] = await tx.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
    if (!to || !host) return;
    const told = await tell(tx, {
      to,
      key: `kept-time:${removed.id}:removed`,
      subject: KEPT_WORDS.removedSubject(host.displayName),
      text: KEPT_WORDS.removedText(host.displayName, whenFor(to, removed.startsAt), removed.lengthMinutes),
      path: `/h/${host.handle}`,
      emailExpiresAt: removed.startsAt,
    });
    if (told) await queueConnectWrote(tx, { to: removed.customerId, key: `kept-time:${removed.id}:removed`, cause: "kept_removed", aboutId: removed.id, expiresAt: removed.startsAt });
  });
}

/**
 * Whether a kept time is over: booked, removed, or its start has passed. One read of its own row, for the page
 * of a request that still stands at its card step: such a request can no longer become a call, and the page must
 * not ask for a card. (Whether an open kept time can be booked right now is another question: `keptTimeToBook`.)
 */
export async function keptTimeOver(keptTimeId: string, now: Date): Promise<boolean> {
  const [kept] = await db.select({ endedAt: schema.keptTimes.endedAt, startsAt: schema.keptTimes.startsAt }).from(schema.keptTimes).where(eq(schema.keptTimes.id, keptTimeId));
  return !kept || kept.endedAt !== null || kept.startsAt <= now;
}

/** The host's own list: her open kept times, soonest first, each with the name of the person it is for. */
export async function keptTimesOfHost(hostId: string, now: Date): Promise<Array<KeptTime & { name: string }>> {
  const open = await openKeptTimesOf(db, hostId, now);
  if (open.length === 0) return [];
  const people = await db
    .select({ id: schema.user.id, name: schema.user.name })
    .from(schema.user)
    .where(
      inArray(
        schema.user.id,
        open.map((kept) => kept.customerId),
      ),
    );
  const nameOf = new Map(people.map((person) => [person.id, person.name]));
  return open.map((kept) => ({ ...kept, name: nameOf.get(kept.customerId) ?? "" }));
}

/**
 * What a person finds on a host's page: the times she keeps for them that can be booked right
 * now, soonest first. Each is asked of the one rule (`keptTimeToBook`), so the box never offers a
 * time that the booking page or the sending would then refuse.
 */
export async function keptTimesFor(personId: string, offer: Offer, now: Date): Promise<KeptTime[]> {
  const mine = (await openKeptTimesOf(db, offer.hostId, now)).filter((kept) => kept.customerId === personId);
  const bookable: KeptTime[] = [];
  for (const kept of mine) {
    if (await keptTimeToBook(db, { keptTimeId: kept.id, customerId: personId, offer, now })) bookable.push(kept);
  }
  return bookable;
}
