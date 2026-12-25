/**
 * A time a host keeps for one person (plans/56-a-time-for-one-person.md): keeping one, removing
 * one, and the two lists (the host's own, and what the person finds on the host's page).
 *
 * What a kept time holds of the host's time, and the one rule for "can it be booked right now",
 * are in bookings.ts, beside everything else that says what others may ask of a host
 * (`takenAsHost`, `keptTimeToBook`). Booking one is an ordinary request (`askForCall`).
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { KeptTime } from "@/db/schema";
import { tell } from "@/lib/messages/messages";
import { receiverLanguages } from "@/lib/receiver-language";
import { queueConnectWrote } from "@/lib/notifications/phone-notices";
import { contactsOf, hostNotesAbout } from "@/lib/people/contacts";
import { accountsForHost, photosForHost, type HandedAccount } from "@/lib/profiles/photo";
import { averagesFor } from "@/lib/ratings/ratings";
import type { ShownAverage } from "@/lib/ratings/rules";
import { identityState, verifiedAmong } from "@/lib/safety/identity";
import { ID_CHECK_REFUSALS } from "@/lib/safety/identity-words";
import { mayActWith, mayStillAct } from "@/lib/safety/may-act";
import { endForProposal, keptOpenAt, keptTimeToBook, lockCalendars, offerOf, openKeptTimesOf, takenAsHost, type Offer } from "./bookings";
import { CalendarError, momentIn } from "./calendar";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { KEPT_TIME_REFUSALS, lengthGoneOf } from "./kept-refusals";
import { keptCardSaid } from "./kept-said";
import { cardStaysInAccount, isUuid, KEPT, KEPT_LEAD_MINUTES, keptBookableUntil, keptStartBookable, proposalExpiresAt, touches } from "./rules";
import { INVITE_REFUSALS } from "./invite-refusals";
import { timesEmailFor } from "./times-email";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DAY = 24 * 3_600_000;

/**
 * The people a host can keep a time for (decision 2): those who were her customer in a call that
 * happened, as her "People I have talked to" page has them (never a closed account or a
 * blocked person), and only while the two may act with each other. Most recent call first, each
 * with the start of the last call the two had: it is written beside the name, so that two people
 * with one name can be told apart (plans/75-easier-to-use.md, choice U).
 */
export async function peopleToKeepFor(hostId: string, now: Date): Promise<Array<{ userId: string; name: string; calls: number; lastCallAt: Date }>> {
  const customers = (await contactsOf(hostId, now)).filter((contact) => contact.wasMyCustomer && contact.userId !== hostId);
  const may = await mayActWith(
    hostId,
    customers.map((contact) => contact.userId),
  );
  return customers.filter((contact) => may.has(contact.userId)).map(({ userId, name, calls, lastCallAt }) => ({ userId, name, calls, lastCallAt }));
}

/** What a host is shown about the person she is about to keep a time for (plans/97-keep-a-time-on-a-calendar.md). */
export type KeepCard = {
  name: string;
  photoId: string | null;
  /** The accounts they have connected, by the photo's rule (plans/132). */
  accounts: HandedAccount[];
  /** "2 calls with you · last call Dec 2, 2026", the day in her calendar's time zone. */
  line: string;
  /** How other hosts have rated them as a customer; null while there is too little to show. */
  rating: ShownAverage | null;
  idConfirmed: boolean;
  /** Her own private note about them, or null. */
  note: string | null;
};

/**
 * The card of one person a host can keep a time for, or null. Connect has no profile page for a customer: the card
 * holds what a host may see about a customer beside a request, each piece from the function that decides it there
 * (`aboutWaiting`), and nothing else.
 *
 * Only for someone on her list (`peopleToKeepFor`: her customer in a call that happened, an open account, no block,
 * neither paused). And, as beside a request, whether the two may still act with each other is asked once more,
 * last: a block or a closed account written down while the pieces were read gives no card at all.
 *
 * `language`: the host's, for the card's one line (plans/171, part 3, piece 3n); English when left out.
 */
export async function keepCardFor(hostId: string, customerId: string, timeZone: string, now: Date, language: Language = ENGLISH): Promise<KeepCard | null> {
  const person = (await peopleToKeepFor(hostId, now)).find((one) => one.userId === customerId);
  if (!person) return null;
  const [ratings, confirmed, notes, photos, accounts] = await Promise.all([averagesFor([customerId], "customer", now), verifiedAmong([customerId]), hostNotesAbout(hostId, [customerId]), photosForHost(hostId, [customerId]), accountsForHost(hostId, [customerId])]);
  if (!(await mayStillAct(hostId, customerId))) return null;
  return {
    name: person.name,
    photoId: photos.get(customerId) ?? null,
    accounts: accounts.get(customerId) ?? [],
    line: keptCardSaid(language, timeZone, person),
    rating: ratings.get(customerId) ?? null,
    idConfirmed: confirmed.has(customerId),
    note: notes.get(customerId) ?? null,
  };
}

/** What the calendar she chooses the time on is drawn from (plans/97). Moments are written out, as a page sends them. */
export type KeepWeek = {
  /** Every stretch she is taken for from now on, the break after each included: the list `keepTime` checks against. */
  taken: Array<{ startsAt: string; endsAt: string }>;
  /** The first minute a kept time may start at, and the last. */
  earliest: string;
  latest: string;
  /** Her break after a call: it is part of what a kept time takes of her. */
  breakMinutes: number;
  /** How far ahead a kept time must start, for the sentence that says so; null for a host who cannot be booked. */
  lead: { minutes: number } | null;
};

/**
 * The calendar's numbers for a host. A hint for her eye: `keepTime` decides, under its locks, when she presses
 * "Keep this time". The earliest start is the first whole minute the rule allows (`keptStartBookable`): 10 minutes
 * from now, for a paid and a free call alike (plans/101-booking-on-short-notice.md, rule 6).
 */
export async function keepWeekFor(hostId: string, now: Date, known?: Offer | null): Promise<KeepWeek> {
  const [offer, taken] = await Promise.all([known !== undefined ? known : offerOf(hostId), takenAsHost(db, hostId, now)]);
  const minute = 60_000;
  const cutOff = now.getTime() + (offer ? KEPT_LEAD_MINUTES * minute : 0);
  const earliest = Math.ceil(cutOff / minute) * minute;
  return {
    taken: taken.map((one) => ({ startsAt: one.start.toISOString(), endsAt: one.end.toISOString() })),
    earliest: new Date(earliest).toISOString(),
    latest: new Date(Math.floor((now.getTime() + KEPT.daysAhead * DAY) / minute) * minute).toISOString(),
    breakMinutes: offer?.breakMinutes ?? 0,
    lead: offer ? { minutes: KEPT_LEAD_MINUTES } : null,
  };
}

/**
 * A host keeps a time for one person (decisions 1 to 4), and the person is told once (decision 6).
 * Everything is checked with both calendars locked, the locks a request and a block take: nothing
 * about what she is taken for, or about the two of them, can change between the look and the
 * writing. Her weekly hours and her time off do not limit it: she chose the time herself.
 *
 * `startsAt` is an exact moment; a page reads what the host typed in her calendar's time zone
 * first (`momentIn`). A refusal is a CalendarError, with a sentence for the host: one of the area
 * "kept-time-refusals" (./kept-refusals.ts), which whoever catches it says in her language (plans/171, part 3,
 * piece 3n).
 */
export async function keepTime(input: { hostId: string; customerId: string; startsAt: Date | null; lengthMinutes: number; now: Date }): Promise<KeptTime> {
  const { hostId, customerId, startsAt, lengthMinutes, now } = input;
  if (customerId === hostId) throw new CalendarError(KEPT_TIME_REFUSALS.notYourself);
  const person = (await peopleToKeepFor(hostId, now)).find((one) => one.userId === customerId);
  if (!person) throw new CalendarError(KEPT_TIME_REFUSALS.notThisPerson);
  if (!startsAt || Number.isNaN(startsAt.getTime())) throw new CalendarError(KEPT_TIME_REFUSALS.noStart);

  return db.transaction(async (tx) => {
    await lockCalendars(tx, [hostId, customerId]);
    // Asked again now that the locks are held: a block between the two may have come a moment ago.
    if (!(await mayStillAct(hostId, customerId, tx))) throw new CalendarError(KEPT_TIME_REFUSALS.notThisPerson);
    const offer = await offerOf(hostId, tx);
    if (!offer || !offer.canTakePaid) throw new CalendarError(KEPT_TIME_REFUSALS.cannotBeBooked);
    if (!offer.lengths.includes(lengthMinutes)) throw new CalendarError(KEPT_TIME_REFUSALS.notALength);
    return keepInStep(tx, { offer, customerId, startsAt, lengthMinutes, now });
  });
}

/**
 * The host proposes another time to someone whose request waits for her answer (plans/69-home-page-in-order.md,
 * decision 4, choices O to S). It starts from that one request and takes the person and the length from it, never
 * from a form: so it also works for someone she has never talked to, who can get no ordinary kept time. In one step,
 * under both calendars' locks: the request ends ("passed over", with the reason "the host proposed another time":
 * not a decline, and with no email of its own), and a kept time is made that expires (`proposalExpiresAt`). The
 * person gets the one message about it. If the request is no longer waiting there, nothing is kept and she is told.
 *
 * Not for a request for a call right now, and not at the very start that was asked for: she would end one person's
 * request, keep the same slot for them and so block Accept for the others. Otherwise a proposed time is held to
 * everything a kept time is (not too soon, not touching her calls, her breaks or another kept time, the limits).
 */
export async function proposeTime(input: { hostId: string; bookingId: string; startsAt: Date | null; now: Date }): Promise<KeptTime> {
  const { hostId, startsAt, now } = input;
  const [seen] = isUuid(input.bookingId)
    ? await db
        .select({ id: schema.bookings.id, customerId: schema.bookings.customerId })
        .from(schema.bookings)
        .where(and(eq(schema.bookings.id, input.bookingId), eq(schema.bookings.hostId, hostId)))
    : [];
  if (!seen) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotWaiting);
  if (!startsAt || Number.isNaN(startsAt.getTime())) throw new CalendarError(KEPT_TIME_REFUSALS.noStart);

  return db.transaction(async (tx) => {
    await lockCalendars(tx, [hostId, seen.customerId]);
    const [request] = await tx.select().from(schema.bookings).where(eq(schema.bookings.id, seen.id)).for("update");
    // Answered, taken back or run out a moment before (also when the helper has not yet written the last down).
    if (request.stage !== "waiting" || !request.respondBy || request.respondBy <= now) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotWaiting);
    if (request.source === "now") throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotNow);
    if (startsAt.getTime() === request.startsAt.getTime()) throw new CalendarError(KEPT_TIME_REFUSALS.proposeSameStart);
    // Only a host whose account is not paused, as for Accept; and only while the two may act with each other.
    const [me] = await tx.select({ pausedAt: schema.user.pausedAt, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, hostId));
    if (!me || me.pausedAt || me.closedAt) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotActive);
    if (!(await mayStillAct(hostId, request.customerId, tx))) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNoLonger);
    const offer = await offerOf(hostId, tx);
    if (!offer || !offer.canTakePaid) throw new CalendarError(KEPT_TIME_REFUSALS.cannotBeBooked);
    // The length is the one that was asked for. One she no longer offers could not be booked.
    if (!offer.lengths.includes(request.lengthMinutes)) {
      const gone = lengthGoneOf(request.lengthMinutes);
      throw new CalendarError(gone.sentence, gone.values);
    }
    return keepInStep(tx, { offer, customerId: request.customerId, startsAt, lengthMinutes: request.lengthMinutes, now, inPlaceOf: request });
  });
}

/**
 * "Propose another time" as she sends it, from the website's form and from the phone app alike: the day and time she
 * typed, read in her calendar's time zone, and the time zone her screen showed beside the field. If her calendar has
 * another one by now, what she typed would be read as another hour, and proposing cannot be undone: nothing is
 * proposed, and she is told.
 */
export async function proposeAsTyped(input: { hostId: string; bookingId: string; start: string; zone: string; now: Date }): Promise<KeptTime> {
  const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, input.hostId));
  // (A refusal of her list of requests: the area "invite-refusals".)
  if (calendar && calendar.timeZone !== input.zone) throw new CalendarError(INVITE_REFUSALS.zoneChanged);
  return proposeTime({ bookingId: input.bookingId, hostId: input.hostId, startsAt: calendar ? momentIn(calendar.timeZone, input.start) : null, now: input.now });
}

/**
 * What keeping a time does once it is known for whom and that she can be booked, inside a step that holds both
 * calendars' locks: the rules of the start, of what she is taken for and of how many, the row, and the one message.
 * `inPlaceOf`: the waiting request this time is proposed in place of. That request is ended here, after every
 * refusal and before anything is written, and the kept time gets its expiry and the proposal's own words.
 */
async function keepInStep(tx: Tx, input: { offer: Offer; customerId: string; startsAt: Date; lengthMinutes: number; now: Date; inPlaceOf?: { id: string; startsAt: Date; cardConsentVersion: string | null } }): Promise<KeptTime> {
  const { offer, customerId, startsAt, lengthMinutes, now, inPlaceOf } = input;
  const hostId = offer.hostId;
  // The person books a kept or proposed time with no second yes from her: only a host who has passed the identity
  // check keeps one (plans/82-id-check-before-the-first-call.md).
  // (The refusal is the ID check's own, the area "id-check-refusals": whoever catches it says it in her language.)
  if (!(await identityState(hostId, tx)).passed) throw new CalendarError(ID_CHECK_REFUSALS.beforeKeep);
  // Far enough ahead that it can still be booked (the same rule the booking itself is held to), and not too far.
  if (!keptStartBookable({ startsAt, now })) throw new CalendarError(KEPT_TIME_REFUSALS.tooSoon, { minutes: KEPT_LEAD_MINUTES });
  // It expires, so it never blocks her slot for long; and never later than it can still be booked by the clock. A
  // proposal that would have no time left at all is refused here, before the request it stands in place of is ended.
  const expiresAt = inPlaceOf ? proposalExpiresAt({ startsAt, now }) : null;
  if (expiresAt && expiresAt <= now) throw new CalendarError(KEPT_TIME_REFUSALS.tooSoon, { minutes: KEPT_LEAD_MINUTES });
  if (startsAt.getTime() > now.getTime() + KEPT.daysAhead * DAY) throw new CalendarError(KEPT_TIME_REFUSALS.tooFar, { days: KEPT.daysAhead });
  // She is not taken then: nothing on her list of taken times (her other kept times are on it) touches the call and the break after it.
  const until = new Date(startsAt.getTime() + (lengthMinutes + offer.breakMinutes) * 60_000);
  if ((await takenAsHost(tx, hostId, now)).some((taken) => touches(taken, startsAt, until))) throw new CalendarError(KEPT_TIME_REFUSALS.taken);
  const [to] = await tx.select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, customerId));
  // (A start someone chose out of times she proposed is held for the half hour of its card step: not one of "her" kept times.)
  const open = (await openKeptTimesOf(tx, hostId, now)).filter((kept) => kept.proposalId === null);
  if (open.length >= KEPT.perHost) throw new CalendarError(KEPT_TIME_REFUSALS.tooMany, { most: KEPT.perHost });
  if (open.filter((kept) => kept.customerId === customerId).length >= KEPT.perPerson) throw new CalendarError(KEPT_TIME_REFUSALS.tooManyForOne, { most: KEPT.perPerson, name: to.name });

  // A proposal: the request for the old time ends in this same step, or nothing is kept.
  if (inPlaceOf && !(await endForProposal(tx, { bookingId: inPlaceOf.id, hostId, now }))) throw new CalendarError(KEPT_TIME_REFUSALS.proposeNotWaiting);
  const [kept] = await tx.insert(schema.keptTimes).values({ hostId, customerId, startsAt, lengthMinutes, expiresAt }).returning();
  // Not sent once the time can no longer be booked (for a proposal: once it has expired): an email that arrived then would offer nothing.
  const worthUntil = expiresAt ?? keptBookableUntil({ startsAt });
  // The message and its email are written once, into the other person's messages: in THAT person's language and
  // time zone, never the host's who pressed (plans/171, part 5, piece 5c).
  const language = await receiverLanguages(tx).of(to);
  const said = timesEmailFor(to, language);
  const written = inPlaceOf
    ? said.proposed({ host: offer.displayName, oldStartsAt: inPlaceOf.startsAt, startsAt, minutes: lengthMinutes, until: worthUntil, cardStays: cardStaysInAccount(inPlaceOf.cardConsentVersion) })
    : said.kept({ host: offer.displayName, startsAt, minutes: lengthMinutes });
  const told = await tell(tx, { to, key: `kept-time:${kept.id}:kept`, subject: written.subject, text: written.text, path: keptTimePath(offer.handle, kept.id), emailExpiresAt: worthUntil, language });
  // And on the person's phone (plans/45-phone-apps/15b, decision 7): "Connect has written to you", which leads to the kept time.
  if (told) await queueConnectWrote(tx, { to: customerId, key: `kept-time:${kept.id}:kept`, cause: "kept", aboutId: kept.id, expiresAt: worthUntil });
  return kept;
}

/** The address at which the person books a kept time. It carries the kept time's id and nothing else that counts (decision 7). */
export function keptTimePath(handle: string, keptTimeId: string): string {
  return `/h/${handle}/book?kept=${keptTimeId}`;
}

/**
 * The host removes a kept time that is still open (decision 10). The person is told once, unless
 * the two may no longer act with each other (a block, a pause, a closed account): then nothing
 * is sent. A kept time that was booked, or removed before, or whose start has passed, or a
 * proposed one that has expired, is not open (`keptOpenAt`) and cannot be removed: she is told so.
 */
export async function removeKeptTime(input: { hostId: string; keptTimeId: string; now: Date }): Promise<void> {
  const { hostId, now } = input;
  const [seen] = isUuid(input.keptTimeId)
    ? await db
        .select()
        .from(schema.keptTimes)
        .where(and(eq(schema.keptTimes.id, input.keptTimeId), eq(schema.keptTimes.hostId, hostId)))
    : [];
  if (!seen) throw new CalendarError(KEPT_TIME_REFUSALS.notThere);
  await db.transaction(async (tx) => {
    // The locks the booking of it holds: a kept time is either booked or removed, never both.
    await lockCalendars(tx, [hostId, seen.customerId]);
    const [removed] = await tx
      .update(schema.keptTimes)
      .set({ endedAt: now, endedHow: "removed" })
      .where(and(eq(schema.keptTimes.id, seen.id), keptOpenAt(now)))
      .returning();
    if (!removed) throw new CalendarError(KEPT_TIME_REFUSALS.notThere);
    if (!(await mayStillAct(hostId, removed.customerId, tx))) return;
    const [to] = await tx.select({ id: schema.user.id, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language }).from(schema.user).where(eq(schema.user.id, removed.customerId));
    const [host] = await tx.select({ displayName: schema.hostProfiles.displayName, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
    if (!to || !host) return;
    // Written in the language of the person the time was kept for.
    const language = await receiverLanguages(tx).of(to);
    const written = timesEmailFor(to, language).removed({ host: host.displayName, startsAt: removed.startsAt, minutes: removed.lengthMinutes });
    const told = await tell(tx, { to, key: `kept-time:${removed.id}:removed`, subject: written.subject, text: written.text, path: `/h/${host.handle}`, emailExpiresAt: removed.startsAt, language });
    if (told) await queueConnectWrote(tx, { to: removed.customerId, key: `kept-time:${removed.id}:removed`, cause: "kept_removed", aboutId: removed.id, expiresAt: removed.startsAt });
  });
}

/**
 * Whether a kept time is over: booked, removed, its start has passed, or (a proposed one) it has expired; that is,
 * no longer open by the one question for that (`keptOpenAt`). One read of its own row, for the page
 * of a request that still stands at its card step: such a request can no longer become a call, and the page must
 * not ask for a card. (Whether an open kept time can be booked right now is another question: `keptTimeToBook`.)
 */
export async function keptTimeOver(keptTimeId: string, now: Date): Promise<boolean> {
  const [open] = await db.select({ id: schema.keptTimes.id }).from(schema.keptTimes).where(and(eq(schema.keptTimes.id, keptTimeId), keptOpenAt(now)));
  return !open;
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
