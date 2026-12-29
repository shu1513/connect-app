/**
 * Testing tool: plays "a time a host keeps for one person" (plans/56-a-time-for-one-person.md)
 * against the local database, and against Stripe's test area for the paid bookings and the one
 * member, and checks every result. No real money moves.
 *
 * It makes its own people (their ids begin with "kt-" and this run's mark), gives them a call in
 * the past where a host needs someone she has talked to, and at its end deletes exactly what it
 * made, in the database and at Stripe. It needs no running server. Where a journey needs a moment
 * that is minutes away (a call "now", more time in a call under way), the time is kept with a clock
 * set three hours back: a kept time can only be made hours ahead.
 *
 * "Propose another time" (plans/69-home-page-in-order.md, part 4) is played here too: a proposal is
 * a kept time that expires. For one check, that a replaced request forgets its card (which stays
 * with the person: plans/121-saved-cards.md), the helper's card clean-up is run for that one request
 * (`removeSavedCards`), and for no other.
 *
 * Usage: npx tsx scripts/kept-time-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { and, eq, inArray, isNotNull, like, or, sql } from "drizzle-orm";
import { sendingMailbox } from "../src/lib/notifications/amazon-send";
import { TERMS_VERSION } from "../src/lib/terms";
import { isOwnFile, readCalendarFile } from "./calendar-file-facts";
import { requireLocalDatabase } from "./local-only";
import { refusalWhileDisputed } from "./stopped-customer";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) throw new Error("This script only runs with a Stripe test key.");
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { stripe } = await import("../src/lib/payments/stripe");
  const B = await import("../src/lib/booking/bookings");
  const K = await import("../src/lib/booking/kept-times");
  const { KEPT_WORDS } = await import("../src/lib/booking/kept-words");
  const { CalendarError, dayInZone } = await import("../src/lib/booking/calendar");
  const { whenFor } = await import("../src/lib/booking/emails");
  const { CARD_CONSENT_VERSION, KEPT, keptBookableUntil, PASSED_OVER, payByAtYes } = await import("../src/lib/booking/rules");
  const { stageWords } = await import("../src/lib/booking/request-words");
  const { requestWords } = await import("../src/lib/home/words");
  const { removeSavedCards } = await import("../src/lib/booking/jobs");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const Wiping = await import("../src/lib/profiles/wiping");
  const { cancelCall } = await import("../src/lib/payments/cancel");
  const { block } = await import("../src/lib/safety/blocks");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { addTimeChoices, askForMoreTime, ExtendError } = await import("../src/lib/extend/extend");
  const J = await import("../src/lib/membership/join");
  const C = await import("../src/lib/membership/charge");
  const M = await import("../src/lib/membership/book");
  const { MEMBERSHIP_WORDING_VERSION } = await import("../src/lib/membership/wording");
  const { BookingError } = B;

  const MIN = 60_000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const RUN = randomUUID().slice(0, 8);
  const MINE = `kt-${RUN}-%`;
  const ZONE = "America/New_York";
  const NOT_OPEN = "That time is no longer open. Please choose another.";
  const now = new Date();
  type Person = { id: string; name: string; email: string };
  let made = 0;
  let cleanUpFailures = 0;

  // ------------------------------------------------------------------------
  // Making people and hosts
  // ------------------------------------------------------------------------
  /** A person who can ask for calls: confirmed, welcomed, and (unless told otherwise) past the identity check a free call needs. */
  async function person(kind: string, opts: { identity?: boolean } = {}): Promise<Person> {
    const id = `kt-${RUN}-${++made}-${kind}`;
    const stamp = new Date();
    const row = { id, name: `Kept ${kind} ${made}`, email: `keptcheck-${RUN}-${made}@example.test` };
    await db.insert(schema.user).values({ ...row, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: ZONE });
    if (opts.identity !== false) await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_keptcheck_${randomUUID()}`, status: "verified", adult: true, verifiedName: row.name, checkedAt: stamp });
    return row;
  }
  /**
   * A host with calls of 30 and 60 minutes, a 5-minute break, a day's notice, and weekly hours from
   * 9 to 12 every day (New York time). Free unless given a price. `memberHours`: also hours from 13
   * to 15 for members only.
   */
  async function host(opts: { price?: number; hours?: boolean; payoutsReady?: boolean; memberHours?: boolean } = {}): Promise<Person> {
    const p = await person("host");
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle: `kt${RUN}${made}`, handleKey: `kt${RUN}${made}`, displayName: `Host ${made}`, pricePer15Cents: opts.price ?? 0, status: "approved", usConfirmedAt: new Date() });
    // (Marked as able to be paid: a payout account cannot be made ready from a script.)
    await db.insert(schema.hostSettings).values({ userId: p.id, payoutsReady: opts.payoutsReady ?? true, freeCancelMinutes: 0 });
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: ZONE, lengths: "30,60", noticeHours: 24, horizonWeeks: 2, breakMinutes: 5 });
    for (let weekday = 1; weekday <= 7 && opts.hours !== false; weekday++) {
      await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 540, endMinute: 720 });
      if (opts.memberHours) await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday, startMinute: 780, endMinute: 900, membersOnly: true });
    }
    return p;
  }
  /** The two have had a call that happened, two days ago unless told otherwise, with `as` as the host: so she has someone she "has talked to". It answers when that call started. */
  async function talked(as: Person, customer: Person, daysAgo = 2): Promise<Date> {
    const startsAt = new Date(Math.floor((Date.now() - daysAgo * DAY) / 1000) * 1000);
    const [call] = await db.insert(schema.calls).values({ hostId: as.id, customerId: customer.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MIN), roomName: `keptcheck-${randomUUID()}`, pricePer15Cents: 0, closedAt: new Date(startsAt.getTime() + 31 * MIN) }).returning();
    await db.insert(schema.bookings).values({ hostId: as.id, customerId: customer.id, startsAt, endsAt: call.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: call.id });
    for (const who of [as.id, customer.id]) {
      await db.insert(schema.attendanceEvents).values({ provider: "livekit", providerEventId: `EV_${randomUUID()}`, callId: call.id, type: "participant_joined", roomSessionId: "RM_keptcheck", participantIdentity: who, participantSessionId: `PA_${randomUUID().slice(0, 8)}`, providerTime: startsAt, payload: "{}" });
    }
    return startsAt;
  }
  /** Someone who was this host's customer in a call that happened. */
  async function customerOf(as: Person, kind: string, opts: { identity?: boolean } = {}): Promise<Person> {
    const p = await person(kind, opts);
    await talked(as, p);
    return p;
  }

  // ------------------------------------------------------------------------
  // Times, asking, reading
  // ------------------------------------------------------------------------
  const today = Temporal.Now.zonedDateTimeISO(ZONE).toPlainDate();
  /** A moment so many days from today, at this time of day in New York. */
  const at = (days: number, hour: number, minute = 0) => new Date(today.add({ days }).toPlainDateTime({ hour, minute }).toZonedDateTime(ZONE).epochMilliseconds);
  const plus = (moment: Date, minutes: number) => new Date(moment.getTime() + minutes * MIN);
  const offerOf = async (hostId: string) => (await B.offerOf(hostId))!;
  const keep = (as: Person, customer: Person, startsAt: Date | null, lengthMinutes = 30, clock = now) => K.keepTime({ hostId: as.id, customerId: customer.id, startsAt, lengthMinutes, now: clock });
  /** The host proposes another time to the person who sent this request (plans/69, decision 4). */
  const propose = (as: Person, bookingId: string, startsAt: Date | null, clock = now) => K.proposeTime({ hostId: as.id, bookingId, startsAt, now: clock });
  /** Asks the way the booking page does: saying which price and cancelling rule were on screen. With `kept`, for a kept time. */
  const ask = async (customer: Person, hostId: string, what: { kept?: string; startsAt?: Date; lengthMinutes?: number; requestKey?: string; seenPrice?: number }) => {
    const offer = await B.offerOf(hostId);
    return B.askForCall({
      customer,
      hostId,
      // For a kept time these two count for nothing: they are read from the kept time's own row.
      startsAt: what.startsAt ?? new Date(0),
      lengthMinutes: what.lengthMinutes ?? 30,
      note: "",
      requestKey: what.requestKey ?? randomUUID(),
      agreedToCardTerms: true,
      seen: { pricePer15Cents: what.seenPrice ?? offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1, cardTermsVersion: CARD_CONSENT_VERSION },
      ...(what.kept !== undefined ? { keptTimeId: what.kept } : {}),
      now,
    });
  };
  /** The sentence a step was refused with, or null when it went through. Anything that is not a refusal fails the journey. */
  const refusal = (work: Promise<unknown>): Promise<string | null> =>
    work.then(
      () => null,
      (error: unknown) => (error instanceof BookingError || error instanceof CalendarError || error instanceof ExtendError ? error.message : Promise.reject(error)),
    );
  const booking = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const keptRow = async (id: string) => (await db.select().from(schema.keptTimes).where(eq(schema.keptTimes.id, id)))[0];
  const busy = (userId: string) => db.select().from(schema.busyEntries).where(eq(schema.busyEntries.userId, userId));
  const message = async (key: string) => (await db.select().from(schema.messages).where(eq(schema.messages.key, key)))[0];
  const email = async (key: string) => (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.dedupeKey, key)))[0];
  const isOpen = async (hostId: string, start: Date, length = 30) => (await B.openTimes(await offerOf(hostId), length, now)).some((open) => open.getTime() === start.getTime());
  /** Whether any time that can be asked for, of either length, would touch this stretch (the break after the call counted). */
  const anyOpenTouches = async (hostId: string, from: Date, until: Date) => {
    const offer = await offerOf(hostId);
    for (const length of offer.lengths) {
      const open = await B.openTimes(offer, length, now);
      if (open.some((start) => start < until && plus(start, length + offer.breakMinutes) > from)) return true;
    }
    return false;
  };
  const bookable = async (keptTimeId: string, customer: Person, hostId: string) => (await B.keptTimeToBook(db, { keptTimeId, customerId: customer.id, offer: await offerOf(hostId), now })) !== null;
  const shownTo = async (customer: Person, hostId: string) => (await K.keptTimesFor(customer.id, await offerOf(hostId), now)).map((kept) => kept.id);
  const pause = (who: Person, on: boolean) => db.update(schema.user).set({ pausedAt: on ? now : null }).where(eq(schema.user.id, who.id));
  const saveCard = async (bookingId: string) => stripe().setupIntents.confirm((await booking(bookingId)).stripeSetupIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });

  // ------------------------------------------------------------------------
  // The journeys
  // ------------------------------------------------------------------------
  const journeys: Array<[string, () => Promise<void>]> = [];
  const journey = (title: string, run: () => Promise<void>) => journeys.push([title, run]);

  journey("Keeping a time, outside and inside her weekly hours, and what it holds", async () => {
    const maria = await host();
    const anna = await customerOf(maria, "anna");
    const bob = await customerOf(maria, "bob");
    const offer = await offerOf(maria.id);
    const inside = at(5, 9);
    const outside = at(5, 20);
    check("before: 9:00 is a time anyone can ask her for, and 8 pm lies outside her hours", (await isOpen(maria.id, inside)) && !(await isOpen(maria.id, outside)));
    check("she can keep a time for the people who were her customer in a call, and for nobody else", (await K.peopleToKeepFor(maria.id, now)).map((p) => p.userId).sort().join() === [anna.id, bob.id].sort().join());

    const evening = await keep(maria, anna, outside);
    check("a time outside her weekly hours is kept: one row, open, with the start and the length she chose", evening.endedAt === null && evening.endedHow === null && evening.startsAt.getTime() === outside.getTime() && evening.lengthMinutes === 30 && evening.customerId === anna.id);
    check("an ordinary kept time has no expiry: two days on it is still open and still holds her time", evening.expiresAt === null && (await K.keptTimesOfHost(maria.id, plus(now, 2 * 24 * 60))).some((k) => k.id === evening.id) && (await B.takenAsHost(db, maria.id, plus(now, 2 * 24 * 60))).some((t) => t.start.getTime() === outside.getTime()));
    const told = await message(`kept-time:${evening.id}:kept`);
    check("the person is told once, under Messages, with the day and time in their own time zone, the length, and the link that books it", told?.userId === anna.id && told.subject === `${offer.displayName} has kept a time for you` && told.body.includes(whenFor({ timeZone: ZONE }, outside)) && told.body.includes("30 minutes") && told.path === `/@${offer.handle}/book?kept=${evening.id}`, told);
    const mailed = await email(`kept-time:${evening.id}:kept`);
    check("and by an email with the same words, which is not sent once the time can no longer be booked: 10 minutes before the start (plans/101, rule 6)", mailed?.to === anna.email && mailed.body.includes(told.body) && mailed.expiresAt?.getTime() === plus(outside, -10).getTime() && mailed.expiresAt.getTime() === keptBookableUntil({ startsAt: outside }).getTime(), mailed?.expiresAt);

    const morning = await keep(maria, anna, inside);
    check("a time inside her hours is kept too", morning.endedAt === null);
    check("nobody can be offered anything that touches it: the call and her break after it", !(await anyOpenTouches(maria.id, inside, plus(inside, 35))));
    check("the moment right after her break is offered again", await isOpen(maria.id, plus(inside, 35)));
    const taken = await B.takenAsHost(db, maria.id, now);
    check("she counts as taken from each kept start to its end and her break of today", taken.length === 2 && taken.some((t) => t.start.getTime() === inside.getTime() && t.end.getTime() === plus(inside, 35).getTime()) && taken.some((t) => t.start.getTime() === outside.getTime() && t.end.getTime() === plus(outside, 35).getTime()), taken);
    const list = await K.keptTimesOfHost(maria.id, now);
    check("her own list shows both, soonest first, each with the person's name", list.map((k) => k.id).join() === [morning.id, evening.id].join() && list.every((k) => k.name === anna.name));

    // A date she took off: that date's own hours, which are none (plans/190).
    const openBefore = await isOpen(maria.id, at(6, 9));
    await db.insert(schema.dayHours).values({ hostId: maria.id, day: today.add({ days: 6 }).toString(), hours: [] });
    check("a date she took off is closed to everyone: its first time was open before, and is not after", openBefore && !(await isOpen(maria.id, at(6, 9))));
    const holiday = await keep(maria, bob, at(6, 10));
    check("a date she took off does not limit a kept time either: she chose it herself", holiday.endedAt === null && !(await isOpen(maria.id, at(6, 10))));
    check("a kept time whose start has passed is no longer open: it holds nothing and is not on her list", (await B.takenAsHost(db, maria.id, plus(outside, 1))).length === 1 && (await K.keptTimesOfHost(maria.id, plus(outside, 1))).map((k) => k.id).join() === holiday.id);
  });

  journey("Two people with one name are told apart by the day of their last call (plans/75-easier-to-use.md, choice U)", async () => {
    const maria = await host();
    const older = await person("sam");
    const newer = await person("sam");
    await db.update(schema.user).set({ name: "Sam Lee" }).where(inArray(schema.user.id, [older.id, newer.id]));
    const olderCall = await talked(maria, older, 9);
    const newerCall = await talked(maria, newer, 2);
    const people = await K.peopleToKeepFor(maria.id, now);
    const lines = people.map((one) => KEPT_WORDS.personLine(one.name, dayInZone(ZONE, one.lastCallAt)));
    check("both are listed under the one name, the latest call first, each with the start of their own last call", people.length === 2 && people.every((one) => one.name === "Sam Lee") && people[0].userId === newer.id && people[0].lastCallAt.getTime() === newerCall.getTime() && people[1].userId === older.id && people[1].lastCallAt.getTime() === olderCall.getTime(), people);
    check("their lines read differently: the name, and the day of the last call in her calendar's time zone", lines[0] === `Sam Lee (last call ${dayInZone(ZONE, newerCall)})` && lines[1] === `Sam Lee (last call ${dayInZone(ZONE, olderCall)})` && lines[0] !== lines[1] && /^Sam Lee \(last call [A-Z][a-z]{2} \d{1,2}, \d{4}\)$/.test(lines[0]), lines.join(" | "));
    const kept = await keep(maria, older, at(5, 20));
    const told = await message(`kept-time:${kept.id}:kept`);
    check("a time kept for the one whose call is older reaches that one: the row, the message and the box on her page are theirs", kept.customerId === older.id && told?.userId === older.id && (await shownTo(older, maria.id)).join() === kept.id);
    check("and the other Sam Lee is told nothing and offered nothing", (await db.select().from(schema.messages).where(eq(schema.messages.userId, newer.id))).length === 0 && (await shownTo(newer, maria.id)).length === 0 && !(await bookable(kept.id, newer, maria.id)));
  });

  journey("What other people, the person, a member and a call \"now\" can ask for", async () => {
    const maria = await host();
    const anna = await customerOf(maria, "anna");
    const bea = await person("stranger");
    const inside = at(5, 9);
    const kept = await keep(maria, anna, inside);
    check("a stranger who asks for that very time the ordinary way is told it is not open", (await refusal(ask(bea, maria.id, { startsAt: inside }))) === NOT_OPEN);
    check("so is the person it is kept for: it is not in the ordinary list for them either", (await refusal(ask(anna, maria.id, { startsAt: inside }))) === NOT_OPEN);
    const after = await ask(bea, maria.id, { startsAt: plus(inside, 35) });
    check("the time right after her break can be asked for as always, and waits for her answer", after.booking.stage === "waiting" && after.booking.keptTimeId === null);
    await B.takeBack({ bookingId: after.booking.id, customerId: bea.id, now });
    check("the person finds the kept time on her page; the stranger finds nothing", (await shownTo(anna, maria.id)).join() === kept.id && (await shownTo(bea, maria.id)).length === 0);

    console.log("   …a member, in hours for members only");
    const mona = await host({ price: 1000, memberHours: true });
    await db.insert(schema.membershipOffers).values({ hostId: mona.id, on: true, pricePer15Cents: 750, includedMinutes: 60 });
    const before = await switches();
    if (before.memberships !== "everyone") await setSwitches({ memberships: "named", membershipsHosts: [...before.membershipsHosts, mona.id] });
    try {
      const member = await customerOf(mona, "member");
      const cara = await customerOf(mona, "cara");
      // A member the real way: invited, joined with the box ticked, paid. The month's money is only held, never taken.
      const invitation = await J.invite({ hostId: mona.id, customerId: member.id, now: new Date() });
      const started = await J.join({ customerId: member.id, inviteId: invitation.inviteId, requestId: randomUUID(), agreed: true, wordingVersion: MEMBERSHIP_WORDING_VERSION, now: new Date() });
      await C.payNow({ monthId: started.monthId, memberId: member.id });
      const monthOf = async () => (await db.select().from(schema.membershipMonths).where(eq(schema.membershipMonths.id, started.monthId)))[0];
      await stripe().paymentIntents.confirm((await monthOf()).stripePaymentIntentId!, { payment_method: "pm_card_visa", return_url: "https://example.com/return" });
      await C.syncMonth(started.monthId, new Date());
      const membersTime = at(5, 13);
      const view = (await M.memberBookingView(member.id, mona.id, now))!;
      const memberTimes = async () => (await M.memberOpenTimes(view, 30, now)).map((time) => time.startsAt.getTime());
      check("before: the member is offered 1 pm, a time for members only", Boolean(view) && (await memberTimes()).includes(membersTime.getTime()));
      await keep(mona, cara, membersTime);
      check("kept for someone else, the member is no longer offered it or anything that touches it", !(await memberTimes()).some((start) => start < plus(membersTime, 35).getTime() && start + 35 * MIN > membersTime.getTime()));
      const asMember = await refusal(M.bookAsMember({ customer: member, hostId: mona.id, startsAt: membersTime, lengthMinutes: 30, requestKey: randomUUID(), seen: { pricePer15Cents: view.month.pricePer15Cents, freeCancelMinutes: 0, wordsVersion: CARD_CONSENT_VERSION }, now }));
      check("and booking it with membership time is refused, with no money taken for it", asMember === NOT_OPEN && (await monthOf()).status === "held", `${asMember} ${(await monthOf()).status}`);
    } finally {
      if (before.memberships !== "everyone") await setSwitches({ memberships: before.memberships, membershipsHosts: before.membershipsHosts });
    }

    console.log("   …a call \"now\"");
    const dan = await customerOf(maria, "dan");
    const eve = await person("eve");
    const t = new Date(Math.ceil(Date.now() / MIN) * MIN);
    const available = () => db.update(schema.hostCalendars).set({ availableUntil: plus(t, 120), availableSeenAt: t }).where(eq(schema.hostCalendars.userId, maria.id));
    await available();
    check("before: she says she is available, and a 30-minute call now fits", (await B.instantOffer(maria.id, t))?.lengths.includes(30) === true);
    // (Kept with a clock set three hours back: a kept time can only be made hours ahead.)
    const soon = await keep(maria, dan, plus(t, 20), 30, plus(t, -180));
    check("with a kept time 20 minutes away, no call now is offered that would run into it", (await B.instantOffer(maria.id, t)) === null);
    await K.removeKeptTime({ hostId: maria.id, keptTimeId: soon.id, now: t });
    const asked = await B.askNow({ customer: eve, hostId: maria.id, lengthMinutes: 30, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 0 }, now: t });
    check("with nothing in the way a call now is asked for and waits for her answer", asked.booking.stage === "waiting");
    // She keeps a time 5 minutes away while that request waits; her yes would start a call that runs into it.
    await keep(maria, dan, plus(t, 5), 30, plus(t, -180));
    const yes = await refusal(B.accept({ bookingId: asked.booking.id, hostId: maria.id, now: plus(t, 0.1) }));
    const [calendar] = await db.select().from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, maria.id));
    check("her yes to the call now is refused for its real start, and names the person the time is kept for", yes === `You are keeping that time for ${dan.name}. Remove the kept time first, or decline this request.`, yes);
    check("and nothing of that yes stays: the request still waits, she is still available, she has no call", (await booking(asked.booking.id)).stage === "waiting" && calendar.availableUntil !== null && (await busy(maria.id)).length === 0);
    await B.decline({ bookingId: asked.booking.id, hostId: maria.id, now: plus(t, 0.2) });
    check("she can decline it instead", (await booking(asked.booking.id)).stage === "declined");
    await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null }).where(eq(schema.hostCalendars.userId, maria.id));
  });

  journey("A free kept time: a stranger with the link, another start in the link, an older request in the way, and the call fixed at once", async () => {
    const nina = await host();
    const other = await host();
    const anna = await customerOf(nina, "anna");
    const bea = await person("bea");
    const cy = await person("cy");
    const offer = await offerOf(nina.id);
    const T = at(6, 9);
    const older = await ask(bea, nina.id, { startsAt: T });
    const older2 = await ask(cy, nina.id, { startsAt: T });
    const kept = await keep(nina, anna, T);
    check("she can keep a time that others have asked for: a waiting request holds nothing of hers", older.booking.stage === "waiting" && older2.booking.stage === "waiting" && kept.endedAt === null);
    const yes = await refusal(B.accept({ bookingId: older.booking.id, hostId: nina.id, now }));
    check("her yes to the older request is refused, with the person's name and what she can do", yes === `You are keeping that time for ${anna.name}. Remove the kept time first, or decline this request.`, yes);
    check("and that request still waits; she is taken for nothing", (await booking(older.booking.id)).stage === "waiting" && (await busy(nina.id)).length === 0);

    console.log("   …a stranger with the link");
    check("the one rule says no to a stranger who has the link", !(await bookable(kept.id, bea, nina.id)) && (await bookable(kept.id, anna, nina.id)));
    const strangers = [
      await refusal(ask(bea, nina.id, { kept: kept.id })),
      await refusal(ask(anna, nina.id, { kept: randomUUID() })),
      await refusal(ask(anna, nina.id, { kept: "not-an-id" })),
      await refusal(ask(anna, other.id, { kept: kept.id })),
    ];
    check("sending is refused like any time that is not open: for the stranger, for an id that names nothing, and for the id with another host", strangers.every((said) => said === NOT_OPEN), strangers);
    check("and nothing was made by any of that", (await db.select().from(schema.bookings).where(and(inArray(schema.bookings.customerId, [bea.id, anna.id]), isNotNull(schema.bookings.keptTimeId)))).length === 0 && (await keptRow(kept.id)).endedAt === null);

    console.log("   …the person books it, through a link that names another start and length");
    const requestKey = randomUUID();
    const sent = await ask(anna, nina.id, { kept: kept.id, startsAt: at(7, 10), lengthMinutes: 60, requestKey });
    const made = sent.booking;
    check("the start and the length are the kept time's own, whatever the link or the form said", made.startsAt.getTime() === T.getTime() && made.lengthMinutes === 30 && made.endsAt.getTime() === plus(T, 30).getTime() && made.keptTimeId === kept.id, `${made.startsAt.toISOString()} ${made.lengthMinutes}`);
    check("the call is fixed in that same step: no card step, no waiting", made.stage === "accepted" && made.callId !== null && sent.clientSecret === null && made.decidedAt !== null, made.stage);
    const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, made.callId!));
    check("a real call at the kept time, with no payment for a free call", call.startsAt.getTime() === T.getTime() && call.endsAt.getTime() === plus(T, 30).getTime() && call.hostId === nina.id && call.customerId === anna.id && (await db.select().from(schema.payments).where(eq(schema.payments.callId, call.id))).length === 0);
    const [hers] = await busy(nina.id);
    const [theirs] = await busy(anna.id);
    check("she is taken for the call and her break, the person for the call and the time kept free after it", hers?.endsAt.getTime() === plus(T, 35).getTime() && hers.startsAt.getTime() === T.getTime() && theirs?.endsAt.getTime() === plus(T, 32).getTime());
    const ended = await keptRow(kept.id);
    check("the kept time has ended as booked", ended.endedHow === "booked" && ended.endedAt !== null);
    const others = [await booking(older.booking.id), await booking(older2.booking.id)];
    // Nothing ends by itself (plans/135-a-clashing-request-stays.md): they stay on her list, without Accept, and nobody is told.
    check("the older requests for that time stay, without Accept, and their people are told nothing", others.every((b) => b.stage === "waiting") && (await B.requestsWithTimeTaken(others.map((b) => b.id))).size === 2 && !(await email(`passed_over:${older.booking.id}:customer`)), others.map((b) => b.stage));
    const toPerson = await email(`accepted:${made.id}:customer`);
    const toHost = await email(`accepted:${made.id}:host`);
    check("the person is told the call is booked, without \"accepted your request\"", toPerson?.subject === `Your call with ${offer.displayName} is booked` && toPerson.to === anna.email, toPerson?.subject);
    check("she is told who booked the time she kept, and that there was nothing to accept", toHost?.subject === `${anna.name} booked the time you kept for them` && toHost.body.includes("You kept this time for them, so there was nothing for you to accept."), toHost?.subject);
    check("the \"your request was sent, others can still ask\" email is not written for it", !(await email(`sent:${made.id}:customer`)));
    // Calls in your own calendar (plans/145, part 1): a booked kept time emails both people already, so each of
    // those two emails carries the receiver's own entry, and the host gets no further email for it.
    const entry = { callId: call.id, startsAt: T, minutes: 30, sender: sendingMailbox() };
    check("the person's email carries an invitation: their own entry of the call, which names the host and no address but their own", isOwnFile(readCalendarFile(toPerson?.calendarFile), { ...entry, kind: "invitation", role: "customer", count: 0, otherName: offer.displayName, to: anna.email }), toPerson?.calendarFile ?? "no file");
    check("the host's email carries hers, which names the person and no address but her own; there is no short email besides", isOwnFile(readCalendarFile(toHost?.calendarFile), { ...entry, kind: "invitation", role: "host", count: 0, otherName: anna.name, to: nina.email }) && (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, nina.email), like(schema.emailOutbox.subject, "Call with %")))).length === 0, toHost?.calendarFile ?? "no file");
    check("the email that said a time was kept, when nothing was booked yet, carries no file", (await email(`kept-time:${kept.id}:kept`))?.calendarFile === null);
    check("it never waits for her answer: not on her list of requests, and not marked for her hourly email", !(await B.waitingForHost(nina.id)).some((row) => row.booking.id === made.id) && made.hostNotifiedAt === null);

    console.log("   …sent twice, booked twice, cancelled");
    const again = await ask(anna, nina.id, { kept: kept.id, requestKey });
    check("the same form sent again finds the call it made, and makes no second one", again.booking.id === made.id && (await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, nina.id), eq(schema.calls.customerId, anna.id), eq(schema.calls.startsAt, T)))).length === 1);
    check("a kept time is booked once: a new try is refused, and it is gone from her page and from the host's list", (await refusal(ask(anna, nina.id, { kept: kept.id }))) === NOT_OPEN && (await shownTo(anna, nina.id)).length === 0 && (await K.keptTimesOfHost(nina.id, now)).length === 0);
    await cancelCall({ call, payment: null, by: "customer", now });
    const short = await email(`cancelled_by_customer:${made.id}:customer`);
    check("cancelled by the person: the host's email takes the call out of her calendar, and one short email takes it out of theirs", isOwnFile(readCalendarFile((await email(`cancelled_by_customer:${made.id}:host`))?.calendarFile), { ...entry, kind: "cancellation", role: "host", count: 1, otherName: anna.name, to: nina.email }) && Boolean(short?.body.includes("You cancelled this call. This email takes it out of your calendar.")) && isOwnFile(readCalendarFile(short?.calendarFile), { ...entry, kind: "cancellation", role: "customer", count: 1, otherName: offer.displayName, to: anna.email }), short?.body);
    check("cancelling the call later does not bring the kept time back; the time is simply open to everyone again", (await booking(made.id)).stage === "cancelled" && (await keptRow(kept.id)).endedHow === "booked" && (await shownTo(anna, nina.id)).length === 0 && (await isOpen(nina.id, T)));
  });

  journey("Booking a kept time is an ordinary request in everything else", async () => {
    const nina = await host();
    const elsewhere = await host();
    const dee = await customerOf(nina, "dee");
    const first = await ask(dee, nina.id, { startsAt: at(7, 9) });
    await B.decline({ bookingId: first.booking.id, hostId: nina.id, now });
    // A "no" is a no to that time, not to the person (plans/101-booking-on-short-notice.md, rule 10).
    const again = await ask(dee, nina.id, { startsAt: at(8, 9) });
    check("after her \"no\", the person can ask her for another time at once", again.booking.stage === "waiting");
    await B.takeBack({ bookingId: again.booking.id, customerId: dee.id, now });
    const kept = await keep(nina, dee, at(8, 9));
    const booked = await ask(dee, nina.id, { kept: kept.id });
    check("and a time she then keeps for that person can be booked: keeping it is her yes", booked.booking.stage === "accepted");

    const noId = await customerOf(nina, "noid", { identity: false });
    const forNoId = await keep(nina, noId, at(9, 9));
    check("the identity rule stays: before a first free call the person confirms who they are", (await refusal(ask(noId, nina.id, { kept: forNoId.id }))) === "Before your first free call, please confirm who you are on your account page.");

    const fay = await customerOf(nina, "fay");
    const forFay = await keep(nina, fay, at(10, 9));
    check("the price the person was shown still counts: another price on the form sends nothing", (await refusal(ask(fay, nina.id, { kept: forFay.id, seenPrice: 500 }))) === "This host's price or cancelling rule changed while you were looking. Please check the details again.");
    // The person is already taken then: a request of their own with another host.
    const ownTaken = () => B.customerTakenThen(db, fay.id, forFay.startsAt, plus(forFay.startsAt, forFay.lengthMinutes));
    check("before: the look the booking page takes at the person's own times finds nothing in the way", !(await ownTaken()));
    const own = await ask(fay, elsewhere.id, { startsAt: at(10, 9) });
    const taken = await refusal(ask(fay, nina.id, { kept: forFay.id }));
    check("the person's own taken times still count, and the kept time stays open for later", taken === B.TAKEN_THEN && (await keptRow(forFay.id)).endedAt === null, taken);
    check("the booking page's look says the same as the sending, so the page does not promise a call: taken; while the rule about the host still says the time can be booked", (await ownTaken()) && (await bookable(forFay.id, fay, nina.id)));
    await B.takeBack({ bookingId: own.booking.id, customerId: fay.id, now });
    // A request of their own that only touches the 2 minutes kept free after the kept call counts too, as in the sending.
    const justAfter = await ask(fay, elsewhere.id, { startsAt: plus(at(10, 9), 35) });
    check("a request of their own right after their break of 2 minutes does not count as in the way", justAfter.booking.stage === "waiting" && !(await ownTaken()));
    await B.takeBack({ bookingId: justAfter.booking.id, customerId: fay.id, now });
    check("free again, the page's look is clear and they book it", !(await ownTaken()) && (await ask(fay, nina.id, { kept: forFay.id })).booking.stage === "accepted");

    console.log("   …what the host does herself is not limited by her kept times");
    const gus = await customerOf(nina, "gus");
    const forGus = await keep(nina, gus, at(11, 9));
    const hers = await ask(nina, elsewhere.id, { startsAt: at(11, 9) });
    check("she can ask another host for a call at a time she is keeping", hers.booking.stage === "waiting");
    check("the kept time can then simply no longer be booked: she is taken by something else", !(await bookable(forGus.id, gus, nina.id)) && (await shownTo(gus, nina.id)).length === 0 && (await refusal(ask(gus, nina.id, { kept: forGus.id }))) === NOT_OPEN);
    await B.takeBack({ bookingId: hers.booking.id, customerId: nina.id, now });
    check("when her own request is gone, it can be booked again", (await bookable(forGus.id, gus, nina.id)) && (await ask(gus, nina.id, { kept: forGus.id })).booking.stage === "accepted");
  });

  journey("A paid kept time: fixed when the card is saved; removed while the person is at the card step", async () => {
    const paula = await host({ price: 1000 });
    const zoe = await customerOf(paula, "zoe");
    const offer = await offerOf(paula.id);
    const P1 = at(5, 9);
    const kept = await keep(paula, zoe, P1);
    const stopped = await refusalWhileDisputed(zoe.id, paula.id, () => ask(zoe, paula.id, { kept: kept.id }));
    check("a person whose bank has an open dispute cannot book it, as for any paid request; nothing is written", /Your bank has an open dispute/.test(stopped ?? "") && (await db.select().from(schema.bookings).where(eq(schema.bookings.keptTimeId, kept.id))).length === 0, stopped);

    const draft = await ask(zoe, paula.id, { kept: kept.id, startsAt: at(8, 11), lengthMinutes: 60 });
    check("a paid kept time first needs the card: $20.00 for the 30 minutes that were kept, at her usual price", draft.booking.stage === "card" && Boolean(draft.clientSecret) && draft.booking.totalCents === 2000 && draft.booking.lengthMinutes === 30 && draft.booking.startsAt.getTime() === P1.getTime() && draft.booking.keptTimeId === kept.id, `${draft.booking.stage} ${draft.booking.totalCents}`);
    check("until the card is saved nothing is fixed: the kept time is still open and still holds the time, and there is no call", (await keptRow(kept.id)).endedAt === null && !(await isOpen(paula.id, P1)) && (await busy(paula.id)).length === 0 && (await busy(zoe.id)).length === 0);
    check("finishing before the card is saved changes nothing", (await B.finishCardStep({ bookingId: draft.booking.id, customerId: zoe.id, now })).stage === "card");
    await saveCard(draft.booking.id);
    const done = await B.finishCardStep({ bookingId: draft.booking.id, customerId: zoe.id, now });
    check("when the card is saved, the call is fixed in that same step", done.stage === "accepted" && done.callId !== null && done.stripePaymentMethodId !== null && done.requestedAt !== null, done.stage);
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, done.callId!));
    check("with its payment record: $20.00 to be held on the saved card before the call, by the time to pay by that booking it wrote down (booking a kept time is her yes: plans/101, rules 3 and 6)", payment?.bookedCents === 2000 && payment.status === "awaiting_payment" && done.payBy?.getTime() === payByAtYes({ startsAt: P1, at: now }).getTime(), `${payment?.bookedCents} ${payment?.status}`);
    check("she is taken for the call and her break, and the kept time has ended as booked", (await busy(paula.id))[0]?.endsAt.getTime() === plus(P1, 35).getTime() && (await keptRow(kept.id)).endedHow === "booked");
    check("both are told the call is booked; no \"sent\" email was written", (await email(`accepted:${done.id}:customer`))?.subject === `Your call with ${offer.displayName} is booked` && (await email(`accepted:${done.id}:host`))?.subject === `${zoe.name} booked the time you kept for them` && !(await email(`sent:${done.id}:customer`)));
    check("finishing again changes nothing", (await B.finishCardStep({ bookingId: draft.booking.id, customerId: zoe.id, now })).stage === "accepted" && (await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, paula.id), eq(schema.calls.startsAt, P1)))).length === 1);

    console.log("   …she removes a kept time while the person is at the card step");
    const P2 = at(6, 9);
    const second = await keep(paula, zoe, P2);
    const atCard = await ask(zoe, paula.id, { kept: second.id });
    check("someone who is not its host cannot remove an open kept time: it stays open", (await refusal(K.removeKeptTime({ hostId: zoe.id, keptTimeId: second.id, now }))) === KEPT_WORDS.notThere && (await keptRow(second.id)).endedAt === null);
    check("while it is open, the request's page asks for the card (the kept time is not over)", !(await K.keptTimeOver(second.id, now)));
    await K.removeKeptTime({ hostId: paula.id, keptTimeId: second.id, now });
    check("once she has removed it, the request's page is told the kept time is over: no card form, no promise of a booking", await K.keptTimeOver(second.id, now));
    const told = await message(`kept-time:${second.id}:removed`);
    check("removing ends it, and the person is told once with the day and time", (await keptRow(second.id)).endedHow === "removed" && told?.userId === zoe.id && told.subject === `${offer.displayName} is no longer keeping a time for you` && told.body.includes(whenFor({ timeZone: ZONE }, P2)) && Boolean(await email(`kept-time:${second.id}:removed`)), told);
    await saveCard(atCard.booking.id);
    const late = await B.finishCardStep({ bookingId: atCard.booking.id, customerId: zoe.id, now });
    check("the card saved afterwards books nothing: the request ends at its card step, with the reason", late.stage === "ran_out" && late.endedReason === NOT_OPEN && late.callId === null, `${late.stage} ${late.endedReason}`);
    check("no call, nobody taken, and the time is open to everyone again", (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, late.id))).length === 0 && (await isOpen(paula.id, P2)));
    const twice = [
      await refusal(K.removeKeptTime({ hostId: paula.id, keptTimeId: second.id, now })),
      await refusal(K.removeKeptTime({ hostId: paula.id, keptTimeId: kept.id, now })),
      await refusal(K.removeKeptTime({ hostId: paula.id, keptTimeId: "not-an-id", now })),
    ];
    check("a kept time that was removed or booked cannot be removed again, nor can an id that names nothing", twice.every((said) => said === KEPT_WORDS.notThere), twice);

    console.log("   …the person takes another call at that time while entering the card");
    const P3 = at(7, 9);
    const third = await keep(paula, zoe, P3);
    const waiting = await ask(zoe, paula.id, { kept: third.id });
    const someone = await person("someone");
    await B.createTestCall({ hostId: someone.id, customerId: zoe.id, startsAt: P3, endsAt: plus(P3, 30), pricePer15Cents: 0, freeCancelMinutes: 0 });
    await saveCard(waiting.booking.id);
    const clashed = await B.finishCardStep({ bookingId: waiting.booking.id, customerId: zoe.id, now });
    check("the request ends at its card step, with a reason that is true whoever of the two was taken", clashed.stage === "ran_out" && clashed.endedReason === "you or the host already have a request or a call at that time, or right after it" && clashed.callId === null, `${clashed.stage} ${clashed.endedReason}`);
    check("and nothing half-written stays: no call, she is not taken then, no \"booked\" email, and the kept time is still open", (await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, paula.id), eq(schema.calls.startsAt, P3)))).length === 0 && !(await busy(paula.id)).some((b) => b.startsAt.getTime() === P3.getTime()) && !(await email(`accepted:${clashed.id}:customer`)) && (await keptRow(third.id)).endedAt === null);
    check("a kept time whose start has passed is over for the request's page too", (await K.keptTimeOver(third.id, plus(P3, 1))) && !(await K.keptTimeOver(third.id, now)));

    console.log("   …the sending goes through and the fixing is then refused: the person's account is paused in between");
    // No order of ordinary steps reaches this: everything the fixing looks at was looked at a moment before, in the
    // same step. Only something that lands in between does, so the script makes that happen. It holds, unfinished, a
    // taken time for the person at that very time: the sending waits behind it, with every look before it over. Then
    // the person's account is paused, the held taken time is given up, and the step goes on: the sending now goes
    // through, and the fixing finds the paused account and refuses.
    const P4 = at(8, 9);
    const fourth = await keep(paula, zoe, P4);
    const held = await ask(zoe, paula.id, { kept: fourth.id });
    await saveCard(held.booking.id);
    class GivenUp extends Error {}
    let isHeld = () => {};
    let letGo = () => {};
    const untilHeld = new Promise<void>((done) => (isHeld = done));
    const untilLetGo = new Promise<void>((done) => (letGo = done));
    let holder = 0;
    const holding = db
      .transaction(async (tx) => {
        // (Hung on a request of the person's that has ended: a taken time needs a request to belong to.)
        await tx.insert(schema.busyEntries).values({ bookingId: late.id, userId: zoe.id, startsAt: P4, endsAt: plus(P4, 32) });
        holder = ((await tx.execute(sql`select pg_backend_pid() as pid`)) as unknown as { pid: number }[])[0].pid;
        isHeld();
        await untilLetGo;
        throw new GivenUp();
      })
      .catch((error) => (error instanceof GivenUp ? undefined : Promise.reject(error)));
    await untilHeld;
    let seenWaiting = false;
    let fixing: Promise<Awaited<ReturnType<typeof B.finishCardStep>>> | undefined;
    let refused: Awaited<ReturnType<typeof B.finishCardStep>> | undefined;
    try {
      fixing = B.finishCardStep({ bookingId: held.booking.id, customerId: zoe.id, now });
      for (let i = 0; i < 200 && !seenWaiting; i++) {
        const [{ n }] = (await db.execute(sql`select count(*)::int as n from pg_stat_activity a where a.wait_event_type = 'Lock' and ${holder} = any(pg_blocking_pids(a.pid))`)) as unknown as { n: number }[];
        seenWaiting = n > 0;
        if (!seenWaiting) await new Promise((done) => setTimeout(done, 100));
      }
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, zoe.id));
      letGo();
      await holding;
      refused = await fixing;
    } finally {
      letGo();
      await holding.catch(() => undefined);
      await fixing?.catch(() => undefined);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, zoe.id));
    }
    check("(the step was seen waiting at its sending: every look before it was over when the pause landed)", seenWaiting);
    check("the request ends at its card step, with a sentence for the customer", refused?.stage === "ran_out" && refused.endedReason === "This time can no longer be booked." && refused.callId === null, `${refused?.stage} ${refused?.endedReason}`);
    check("the sending is undone with the fixing: it was never a waiting request", refused?.requestedAt === null && refused.respondBy === null && refused.decidedAt === null && !(await B.waitingForHost(paula.id)).some((row) => row.booking.id === held.booking.id));
    check("neither person is taken for it, and there is no call and no payment record", (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, held.booking.id))).length === 0 && !(await busy(paula.id)).some((b) => b.startsAt.getTime() === P4.getTime()) && !(await busy(zoe.id)).some((b) => b.startsAt.getTime() === P4.getTime()) && (await db.select().from(schema.calls).where(and(eq(schema.calls.hostId, paula.id), eq(schema.calls.startsAt, P4)))).length === 0 && (await db.select().from(schema.payments).innerJoin(schema.calls, eq(schema.calls.id, schema.payments.callId)).where(and(eq(schema.calls.hostId, paula.id), eq(schema.calls.startsAt, P4)))).length === 0);
    check("no email was written for it, and the kept time is still open", !(await email(`accepted:${held.booking.id}:customer`)) && !(await email(`accepted:${held.booking.id}:host`)) && !(await email(`sent:${held.booking.id}:customer`)) && (await keptRow(fourth.id)).endedAt === null && (await keptRow(fourth.id)).endedHow === null);
  });

  journey("When a time can be kept: every refusal", async () => {
    const rosa = await host();
    const people: Person[] = [];
    for (let i = 1; i <= 6; i++) people.push(await customerOf(rosa, `p${i}`));
    const [p1, p2, p3, p4, p5, p6] = people;
    const kept = (work: Promise<unknown>) => refusal(work);
    const far = at(5, 15);

    console.log("   …who");
    const stranger = await person("stranger");
    const herHost = await host();
    await talked(herHost, rosa);
    check("never for herself", (await kept(keep(rosa, rosa, far))) === KEPT_WORDS.notYourself);
    check("not for a stranger, and not for someone who was only her host", (await kept(keep(rosa, stranger, far))) === KEPT_WORDS.notThisPerson && (await kept(keep(rosa, herHost, far))) === KEPT_WORDS.notThisPerson);
    await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, p6.id));
    check("not for someone whose account is paused", (await kept(keep(rosa, p6, far))) === KEPT_WORDS.notThisPerson);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, p6.id));
    await block({ blockerId: p6.id, blockedId: rosa.id, now });
    check("not for someone who has blocked her; they are no longer among the people she can choose", (await kept(keep(rosa, p6, far))) === KEPT_WORDS.notThisPerson && !(await K.peopleToKeepFor(rosa.id, now)).some((p) => p.userId === p6.id));

    console.log("   …she can be booked at all, and the length");
    const noHours = await host({ hours: false });
    const notPayable = await host({ price: 1000, payoutsReady: false });
    check("not while she cannot be booked: no weekly hours, or a price without a payout account", (await kept(keep(noHours, await customerOf(noHours, "q"), far))) === KEPT_WORDS.cannotBeBooked && (await kept(keep(notPayable, await customerOf(notPayable, "q"), far))) === KEPT_WORDS.cannotBeBooked);
    check("only a length she offers", (await kept(keep(rosa, p1, far, 45))) === KEPT_WORDS.notALength);
    check("a start is needed", (await kept(keep(rosa, p1, null))) === KEPT_WORDS.noStart && (await kept(keep(rosa, p1, new Date(Number.NaN)))) === KEPT_WORDS.noStart);

    console.log("   …far enough ahead, and not too far");
    const paula = await host({ price: 1000 });
    const zed = await customerOf(paula, "zed");
    // The same 10 minutes for a free and a paid call (plans/101-booking-on-short-notice.md, rule 6).
    const tooSoonFree = [await kept(keep(rosa, p1, plus(now, 5))), await kept(keep(rosa, p1, plus(now, 9)))];
    check("a free time 5 or 9 minutes ahead is too soon: refused", tooSoonFree.every((said) => said === KEPT_WORDS.tooSoon(10)), tooSoonFree);
    const justFree = await keep(rosa, p1, plus(now, 10));
    check("10 minutes ahead it is kept, and can be booked", justFree.endedAt === null && (await bookable(justFree.id, p1, rosa.id)));
    await K.removeKeptTime({ hostId: rosa.id, keptTimeId: justFree.id, now });
    check("a paid time 9 minutes ahead: refused in the same words", (await kept(keep(paula, zed, plus(now, 9)))) === KEPT_WORDS.tooSoon(10));
    const justPaid = await keep(paula, zed, plus(now, 10));
    check("10 minutes ahead it is kept, and can be booked", justPaid.endedAt === null && (await bookable(justPaid.id, zed, paula.id)));
    await K.removeKeptTime({ hostId: paula.id, keptTimeId: justPaid.id, now });
    check("at most 90 days ahead", (await kept(keep(rosa, p1, new Date(now.getTime() + 90 * DAY + MIN)))) === KEPT_WORDS.tooFar && KEPT.daysAhead === 90);

    console.log("   …she is not taken then");
    const C1 = at(8, 9);
    const request = await ask(p1, rosa.id, { startsAt: C1 });
    await B.accept({ bookingId: request.booking.id, hostId: rosa.id, now });
    const inTheWay = [await kept(keep(rosa, p2, plus(C1, 10))), await kept(keep(rosa, p2, plus(C1, 32))), await kept(keep(rosa, p2, plus(C1, -32)))];
    check("not during a call of hers, not in her break after it, and not so that its own break runs into the call", inTheWay.every((said) => said === KEPT_WORDS.taken), inTheWay);
    const afterBreak = await keep(rosa, p2, plus(C1, 35));
    check("right after her break it is kept", afterBreak.endedAt === null);
    check("another kept time must leave the first one and its break alone", (await kept(keep(rosa, p3, plus(C1, 68)))) === KEPT_WORDS.taken && (await kept(keep(rosa, p3, plus(C1, 5 + 30)))) === KEPT_WORDS.taken);
    // A request of her own, as a customer of another host: her break of today counts after that call too.
    const G = at(9, 9);
    await ask(rosa, herHost.id, { startsAt: G });
    check("nor in her break after a call she asked another host for", (await kept(keep(rosa, p3, plus(G, 33)))) === KEPT_WORDS.taken);
    check("right after that break it is kept", (await keep(rosa, p3, plus(G, 35))).endedAt === null);

    console.log("   …how many");
    for (const open of await K.keptTimesOfHost(rosa.id, now)) await K.removeKeptTime({ hostId: rosa.id, keptTimeId: open.id, now });
    await keep(rosa, p2, at(10, 13));
    await keep(rosa, p2, at(10, 14));
    check("at most 2 open kept times for one person", (await kept(keep(rosa, p2, at(10, 15)))) === KEPT_WORDS.tooManyForOne(p2.name));
    let hour = 15;
    for (const one of [p1, p3, p4, p5]) for (let n = 0; n < 2; n++) await keep(rosa, one, at(10, hour++));
    check("she now keeps 10", (await K.keptTimesOfHost(rosa.id, now)).length === KEPT.perHost);
    const eleventh = await customerOf(rosa, "eleventh");
    check("at most 10 open kept times for a host", (await kept(keep(rosa, eleventh, at(11, 13)))) === KEPT_WORDS.tooMany);
    const [firstOpen] = await K.keptTimesOfHost(rosa.id, now);
    await K.removeKeptTime({ hostId: rosa.id, keptTimeId: firstOpen.id, now });
    check("after she removes one, there is room for another", (await keep(rosa, eleventh, at(11, 13))).endedAt === null);
  });

  journey("More time in a call under way ends where a kept time begins", async () => {
    const tess = await host();
    const ann = await person("ann");
    const uma = await customerOf(tess, "uma");
    const start = new Date(Math.floor(Date.now() / MIN) * MIN - 10 * MIN);
    const end = plus(start, 30);
    const { callId } = await B.createTestCall({ hostId: tess.id, customerId: ann.id, startsAt: start, endsAt: end, pricePer15Cents: 0, freeCancelMinutes: 0 });
    const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
    const nearEnd = plus(end, -1);
    const before = (await addTimeChoices(call, nearEnd)).fits;
    // (Kept with a clock set three hours back: a kept time can only be made hours ahead.)
    const kept = await keep(tess, uma, plus(end, 12), 30, plus(start, -180));
    const fits = (await addTimeChoices(call, nearEnd)).fits;
    check("with a kept time 12 minutes after the call's end, 10 more minutes fit (the call's own 2-minute break is left)", before === 60 && fits === 10, `${before} ${fits}`);
    const more = await refusal(askForMoreTime({ callId, customerId: ann.id, minutes: 15, now: nearEnd }));
    check("asking for 15 more minutes is refused", more === "You can add up to 10 more minutes.", more);
    await K.removeKeptTime({ hostId: tess.id, keptTimeId: kept.id, now: nearEnd });
    check("once she removes the kept time, the full hour fits again", (await addTimeChoices(call, nearEnd)).fits === 60);
    // A proposed time (a kept time that expires). Written straight to the database: a proposal made the real way
    // expires at least 2 hours before its start, so it is never open this close to a call under way.
    const [proposal] = await db.insert(schema.keptTimes).values({ hostId: tess.id, customerId: uma.id, startsAt: plus(end, 12), lengthMinutes: 30, expiresAt: plus(nearEnd, 60) }).returning();
    check("a proposed time that has not expired shortens the time that can be added, like any kept time", (await addTimeChoices(call, nearEnd)).fits === 10);
    await db.update(schema.keptTimes).set({ expiresAt: plus(nearEnd, -1) }).where(eq(schema.keptTimes.id, proposal.id));
    check("once it has expired it no longer does: the full hour fits", (await addTimeChoices(call, nearEnd)).fits === 60);
  });

  journey("A pause and a block", async () => {
    const vera = await host();
    const wim = await customerOf(vera, "wim");
    const xia = await customerOf(vera, "xia");
    const yan = await customerOf(vera, "yan");
    const V1 = at(5, 9);
    const forWim = await keep(vera, wim, V1);

    await pause(wim, true);
    check("while the person's account is paused the kept time cannot be booked, and they are not shown it", !(await bookable(forWim.id, wim, vera.id)) && (await shownTo(wim, vera.id)).length === 0 && (await refusal(ask(wim, vera.id, { kept: forWim.id }))) === NOT_OPEN);
    check("the kept time itself is left: it still holds the time, and she still sees it and can remove it", (await keptRow(forWim.id)).endedAt === null && !(await isOpen(vera.id, V1)) && (await K.keptTimesOfHost(vera.id, now)).some((k) => k.id === forWim.id));
    await pause(wim, false);
    check("when the pause is lifted it can be booked again", (await bookable(forWim.id, wim, vera.id)) && (await shownTo(wim, vera.id)).join() === forWim.id);
    await pause(vera, true);
    check("while her own account is paused nothing of hers can be booked", (await B.offerOf(vera.id)) === null && (await refusal(ask(wim, vera.id, { kept: forWim.id }))) === "This host cannot be booked right now.");
    await pause(vera, false);
    await pause(wim, true);
    await K.removeKeptTime({ hostId: vera.id, keptTimeId: forWim.id, now });
    check("removed while the person is paused: it ends, and nothing is sent to them", (await keptRow(forWim.id)).endedHow === "removed" && !(await message(`kept-time:${forWim.id}:removed`)) && !(await email(`kept-time:${forWim.id}:removed`)));
    await pause(wim, false);

    console.log("   …a block, either way");
    const forXia = await keep(vera, xia, at(5, 15));
    const forYan = await keep(vera, yan, at(5, 16));
    check("before the blocks, each person is shown their kept time", (await shownTo(xia, vera.id)).join() === forXia.id && (await shownTo(yan, vera.id)).join() === forYan.id);
    await block({ blockerId: xia.id, blockedId: vera.id, now });
    await block({ blockerId: vera.id, blockedId: yan.id, now });
    check("after the person blocks her, or she blocks the person, the kept time cannot be booked", !(await bookable(forXia.id, xia, vera.id)) && !(await bookable(forYan.id, yan, vera.id)) && (await refusal(ask(xia, vera.id, { kept: forXia.id }))) === NOT_OPEN && (await refusal(ask(yan, vera.id, { kept: forYan.id }))) === NOT_OPEN);
    check("and neither person is shown it any more", (await shownTo(xia, vera.id)).length === 0 && (await shownTo(yan, vera.id)).length === 0);
    const list = await K.keptTimesOfHost(vera.id, now);
    check("both are left on her list, with the names she chose, for her to remove", list.length === 2 && list.some((k) => k.name === xia.name) && list.some((k) => k.name === yan.name));
    await K.removeKeptTime({ hostId: vera.id, keptTimeId: forXia.id, now });
    await K.removeKeptTime({ hostId: vera.id, keptTimeId: forYan.id, now });
    check("removing them tells neither person anything", !(await message(`kept-time:${forXia.id}:removed`)) && !(await message(`kept-time:${forYan.id}:removed`)) && (await K.keptTimesOfHost(vera.id, now)).length === 0);
  });

  // ------------------------------------------------------------------------
  // Propose another time (plans/69-home-page-in-order.md, part 4)
  // ------------------------------------------------------------------------
  const openFor = async (as: Person, customer: Person, clock = now) => (await K.keptTimesOfHost(as.id, clock)).filter((k) => k.customerId === customer.id);
  const A_DAY_ON = plus(now, 24 * 60 + 1);

  journey("Proposing another time: to whom, and every refusal", async () => {
    const maria = await host();
    const other = await host();
    const offer = await offerOf(maria.id);
    const ned = await person("ned");
    const T = at(6, 9);
    const asked = (await ask(ned, maria.id, { startsAt: T, lengthMinutes: 60 })).booking;
    check("before: Ned, who never talked to her, has a request for 60 minutes waiting; he is not someone she can keep an ordinary time for", asked.stage === "waiting" && !(await K.peopleToKeepFor(maria.id, now)).some((p) => p.userId === ned.id));
    const P = at(7, 15);

    console.log("   …what is refused");
    check("an ordinary kept time for him is still refused: only a proposal starts from his request", (await refusal(keep(maria, ned, P))) === KEPT_WORDS.notThisPerson);
    check("not at the very start that was asked for", (await refusal(propose(maria, asked.id, T))) === KEPT_WORDS.proposeSameStart && KEPT_WORDS.proposeSameStart === "That is the time they asked for. Accept the request.");
    check("a start is needed", (await refusal(propose(maria, asked.id, null))) === KEPT_WORDS.noStart);
    const stranger = await person("stranger");
    const elsewhere = (await ask(stranger, other.id, { startsAt: T })).booking;
    const noRequest = [await refusal(propose(maria, elsewhere.id, P)), await refusal(propose(maria, randomUUID(), P)), await refusal(propose(maria, "not-an-id", P)), await refusal(propose(other, asked.id, P))];
    check("not to a stranger: a proposal starts from a request that waits for her. Another host's request, an id that names nothing, and her request in another host's hands are all refused", noRequest.every((said) => said === KEPT_WORDS.proposeNotWaiting), noRequest);
    check("and the stranger's request with the other host still waits", (await booking(elsewhere.id)).stage === "waiting");
    check("too soon to be booked is refused, as for any kept time", (await refusal(propose(maria, asked.id, plus(now, 9)))) === KEPT_WORDS.tooSoon(10));
    await pause(maria, true);
    check("a host whose account is paused cannot propose", (await refusal(propose(maria, asked.id, P))) === KEPT_WORDS.proposeNotActive);
    await pause(maria, false);
    check("after every refusal the request still waits, nothing is kept, and Ned was told nothing", (await booking(asked.id)).stage === "waiting" && (await K.keptTimesOfHost(maria.id, now)).length === 0 && (await db.select().from(schema.messages).where(eq(schema.messages.userId, ned.id))).length === 0);

    console.log("   …a request for a call right now");
    const nora = await host();
    const eve = await person("eve");
    const t = new Date(Math.ceil(Date.now() / MIN) * MIN);
    await db.update(schema.hostCalendars).set({ availableUntil: plus(t, 120), availableSeenAt: t }).where(eq(schema.hostCalendars.userId, nora.id));
    const rightNow = (await B.askNow({ customer: eve, hostId: nora.id, lengthMinutes: 30, requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: 0 }, now: t })).booking;
    const forNow = await refusal(propose(nora, rightNow.id, at(5, 9), t));
    check("it cannot be given another time, and still waits", rightNow.stage === "waiting" && forNow === KEPT_WORDS.proposeNotNow && (await booking(rightNow.id)).stage === "waiting" && (await K.keptTimesOfHost(nora.id, t)).length === 0, forNow);
    await B.decline({ bookingId: rightNow.id, hostId: nora.id, now: plus(t, 0.2) });
    await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null }).where(eq(schema.hostCalendars.userId, nora.id));

    console.log("   …the proposal");
    const kept = await propose(maria, asked.id, P);
    check("she proposes 3 pm the next day: a kept time for Ned with his request's own length, 60 minutes, which expires 24 hours on", kept.customerId === ned.id && kept.hostId === maria.id && kept.lengthMinutes === 60 && kept.startsAt.getTime() === P.getTime() && kept.endedAt === null && kept.expiresAt?.getTime() === now.getTime() + DAY, kept);
    const old = await booking(asked.id);
    check("his request for the old time ended in that same step: passed over with its own reason, not a decline", old.stage === "passed_over" && old.endedReason === PASSED_OVER.proposed && old.endedReason === "the host proposed another time" && old.endedAt !== null, `${old.stage} ${old.endedReason}`);
    check("its page says \"The host proposed another time\" (to her: \"You proposed another time\"), never that another request was accepted", stageWords(old, "customer") === "The host proposed another time." && stageWords(old, "host") === "You proposed another time." && requestWords(old) === "the host proposed another time");
    check("his time at the old slot is free again", (await busy(ned.id)).length === 0);
    const told = await message(`kept-time:${kept.id}:kept`);
    const mailed = await email(`kept-time:${kept.id}:kept`);
    const zone = { timeZone: ZONE };
    check("he got the one message about the kept time: the old time, the new one, until when it is kept, and the link that books it", told?.userId === ned.id && told.subject === `${offer.displayName} has proposed another time` && told.body.includes(`${offer.displayName} cannot do ${whenFor(zone, T)}`) && told.body.includes(`${whenFor(zone, P)}, for 1 hour`) && told.body.includes(`until ${whenFor(zone, kept.expiresAt!)}`) && told.path === `/@${offer.handle}/book?kept=${kept.id}`, told);
    check("with an email of the same words, which is not sent once the proposal has expired", mailed?.to === ned.email && mailed.body.includes(told.body) && mailed.expiresAt?.getTime() === kept.expiresAt!.getTime());
    const hisMail = (await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, ned.email))).map((row) => row.dedupeKey).filter((key) => key !== `sent:${asked.id}:customer`);
    check("and no other: no \"another request was accepted\", no decline, one message in all", hisMail.join() === `kept-time:${kept.id}:kept` && !(await email(`passed_over:${asked.id}:customer`)) && !(await email(`declined:${asked.id}:customer`)) && (await db.select().from(schema.messages).where(eq(schema.messages.userId, ned.id))).length === 1, hisMail);
    check("it holds her time like any kept time, and is on her list with his name", (await B.takenAsHost(db, maria.id, now)).some((taken) => taken.start.getTime() === P.getTime() && taken.end.getTime() === plus(P, 65).getTime()) && (await K.keptTimesOfHost(maria.id, now)).some((k) => k.id === kept.id && k.name === ned.name));
    check("he finds it on her page and can book it; a stranger with the link cannot", (await shownTo(ned, maria.id)).join() === kept.id && (await bookable(kept.id, ned, maria.id)) && !(await bookable(kept.id, stranger, maria.id)));
    check("after the proposal an ordinary kept time for him is still refused", (await refusal(keep(maria, ned, at(8, 15)))) === KEPT_WORDS.notThisPerson);

    console.log("   …proposals that touch each other, a call or its break");
    const olga = await person("olga");
    const hers = (await ask(olga, maria.id, { startsAt: plus(at(6, 9), 35) })).booking;
    const touching = [await refusal(propose(maria, hers.id, plus(P, 30))), await refusal(propose(maria, hers.id, plus(P, 62))), await refusal(propose(maria, hers.id, plus(P, -32)))];
    check("a second proposal inside the first, in her break after it, or whose own break runs into it, is refused", touching.every((said) => said === KEPT_WORDS.taken), touching);
    const rosa = await person("rosa");
    const C = at(8, 9);
    const call = (await ask(rosa, maria.id, { startsAt: C })).booking;
    await B.accept({ bookingId: call.id, hostId: maria.id, now });
    const onCall = [await refusal(propose(maria, hers.id, plus(C, 10))), await refusal(propose(maria, hers.id, plus(C, 32))), await refusal(propose(maria, hers.id, plus(C, -32)))];
    check("so is one during a call of hers, in her break after it, or whose own break runs into the call", onCall.every((said) => said === KEPT_WORDS.taken), onCall);
    check("after those refusals Olga's request still waits and nothing is kept for her", (await booking(hers.id)).stage === "waiting" && (await openFor(maria, olga)).length === 0);
    const second = await propose(maria, hers.id, plus(P, 65));
    check("right after the first proposal and her break, the second is kept, with Olga's 30 minutes", second.endedAt === null && second.lengthMinutes === 30 && second.expiresAt !== null && (await booking(hers.id)).endedReason === PASSED_OVER.proposed);

    console.log("   …a request that was answered, taken back or ran out a moment before");
    const pat = await person("pat");
    const takenBack = (await ask(pat, maria.id, { startsAt: at(9, 9) })).booking;
    await B.takeBack({ bookingId: takenBack.id, customerId: pat.id, now });
    const declined = (await ask(pat, maria.id, { startsAt: plus(at(9, 9), 35) })).booking;
    await B.decline({ bookingId: declined.id, hostId: maria.id, now });
    const quinn = await person("quinn");
    const late = (await ask(quinn, maria.id, { startsAt: plus(at(9, 9), 70) })).booking;
    const gone = [await refusal(propose(maria, takenBack.id, at(10, 15))), await refusal(propose(maria, declined.id, at(10, 15))), await refusal(propose(maria, call.id, at(10, 15))), await refusal(propose(maria, late.id, at(10, 15), plus(late.respondBy!, 1)))];
    check("taken back, declined, accepted, or past its time to answer: she is told it is no longer waiting", gone.every((said) => said === KEPT_WORDS.proposeNotWaiting), gone);
    check("and nothing is kept for any of them, nothing is said to them about a kept time, and each request is as it was", (await openFor(maria, pat)).length === 0 && (await openFor(maria, quinn)).length === 0 && (await openFor(maria, rosa)).length === 0 && (await db.select().from(schema.messages).where(inArray(schema.messages.userId, [pat.id, quinn.id, rosa.id]))).every((message) => message.key === `declined:${declined.id}:customer`) && (await booking(takenBack.id)).stage === "taken_back" && (await booking(declined.id)).stage === "declined" && (await booking(call.id)).stage === "accepted" && (await booking(late.id)).stage === "waiting");

    console.log("   …the limits of a kept time stay");
    const again = (await ask(ned, maria.id, { startsAt: plus(at(6, 9), 70) })).booking;
    const twoForNed = await propose(maria, again.id, at(10, 15));
    const third = (await ask(ned, maria.id, { startsAt: at(7, 9) })).booking;
    check("two open proposals for one person, and a third is refused; his third request still waits", twoForNed.endedAt === null && (await refusal(propose(maria, third.id, at(11, 15)))) === KEPT_WORDS.tooManyForOne(ned.name) && (await booking(third.id)).stage === "waiting");
  });

  journey("A proposed time is booked with no step by the host; the day's limit; three people and one slot; an account wiped afterwards", async () => {
    const maria = await host();
    const ned = await person("ned");
    const first = (await ask(ned, maria.id, { startsAt: at(6, 9) })).booking;
    await ask(ned, maria.id, { startsAt: plus(at(6, 9), 35) });
    const third = (await ask(ned, maria.id, { startsAt: plus(at(6, 9), 70) })).booking;
    await B.takeBack({ bookingId: third.id, customerId: ned.id, now });
    const tooMany = "You have sent a lot of requests today. Please try again tomorrow.";
    check("before: Ned has asked her three times today, so a fourth request is refused", (await refusal(ask(ned, maria.id, { startsAt: at(7, 9) }))) === tooMany);
    const P = at(7, 15);
    const kept = await propose(maria, first.id, P);
    const sent = await ask(ned, maria.id, { kept: kept.id });
    const made = sent.booking;
    check("the request she replaced does not count in the day's limit: he books the time she offers", made.keptTimeId === kept.id && made.stage === "accepted", made.stage);
    check("the call is fixed in that same step, at the proposed time, with no step by the host", made.callId !== null && sent.clientSecret === null && made.decidedAt !== null && made.startsAt.getTime() === P.getTime() && made.lengthMinutes === 30);
    const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, made.callId!));
    check("a real call; she is taken for it and her break; the proposal has ended as booked and is gone from his view", call.hostId === maria.id && call.customerId === ned.id && call.startsAt.getTime() === P.getTime() && (await busy(maria.id)).some((b) => b.startsAt.getTime() === P.getTime() && b.endsAt.getTime() === plus(P, 35).getTime()) && (await keptRow(kept.id)).endedHow === "booked" && (await shownTo(ned, maria.id)).length === 0);
    check("both are told the call is booked, she that the time she kept was booked", (await email(`accepted:${made.id}:customer`))?.to === ned.email && (await email(`accepted:${made.id}:host`))?.subject === `${ned.name} booked the time you kept for them`);

    console.log("   …three people ask for one slot: two proposals first, then Accept");
    const tina = await host();
    const S = at(8, 9);
    const [a, b, c] = [await person("a"), await person("b"), await person("c")];
    const [ra, rb, rc] = [(await ask(a, tina.id, { startsAt: S })).booking, (await ask(b, tina.id, { startsAt: S })).booking, (await ask(c, tina.id, { startsAt: S })).booking];
    const forA = await propose(tina, ra.id, at(8, 10));
    const forB = await propose(tina, rb.id, at(8, 11));
    check("after two proposals the third request still waits, alone", (await B.waitingForHost(tina.id)).map((row) => row.booking.id).join() === rc.id);
    await B.accept({ bookingId: rc.id, hostId: tina.id, now });
    const after = [await booking(ra.id), await booking(rb.id), await booking(rc.id)];
    check("Accept books the third; the two others ended because she proposed, and were never told \"another request was accepted\"", after[2].stage === "accepted" && after[0].endedReason === PASSED_OVER.proposed && after[1].endedReason === PASSED_OVER.proposed && !(await email(`passed_over:${ra.id}:customer`)) && !(await email(`passed_over:${rb.id}:customer`)));
    check("both proposals are still open and can be booked", (await bookable(forA.id, a, tina.id)) && (await bookable(forB.id, b, tina.id)));
    const [ba, bb] = [(await ask(a, tina.id, { kept: forA.id })).booking, (await ask(b, tina.id, { kept: forB.id })).booking];
    const taken = (await busy(tina.id)).map((entry) => entry.startsAt.getTime()).sort();
    check("everyone has the right thing: three calls, at 9, 10 and 11, and nothing waits for her", ba.stage === "accepted" && bb.stage === "accepted" && taken.join() === [S, at(8, 10), at(8, 11)].map((d) => d.getTime()).join() && (await B.waitingForHost(tina.id)).length === 0 && (await K.keptTimesOfHost(tina.id, now)).length === 0, taken);

    console.log("   …an account is wiped after a proposal, also one that was booked");
    const wes = await person("wes");
    const asked = (await ask(wes, tina.id, { startsAt: at(9, 9) })).booking;
    const open = await propose(tina, asked.id, at(9, 15));
    const pretend = { idCheckRemoved: async () => "removed" as const, customerRemoved: async () => true };
    const longAfter = new Date(Date.now() + 40 * DAY);
    // Wes deletes his account with an open proposal; Ned with a proposal he booked. Each is wiped a month on.
    await closeAccount({ userId: wes.id, by: wes.id, byOwner: true });
    await closeAccount({ userId: ned.id, by: ned.id, byOwner: true });
    const wiped = [await Wiping.wipe(wes.id, longAfter, pretend), await Wiping.wipe(ned.id, longAfter, pretend)];
    check("both wipes ran (the database refused nothing)", wiped.every((result) => result !== "not_due"), wiped);
    check("after an open proposal: the request it replaced and the proposal itself are deleted", !(await booking(asked.id)) && !(await keptRow(open.id)));
    check("after a booked one: the replaced request is deleted; the call's own record and the kept time it names stay", !(await booking(first.id)) && (await booking(made.id))?.keptTimeId === kept.id && Boolean(await keptRow(kept.id)));
  });

  journey("A paid proposed time: the card of the old request is removed; booked when the new card is saved; and what happens after 24 hours", async () => {
    const paula = await host({ price: 1000 });
    const zoe = await person("zoe");
    const T = at(5, 9);
    const draft = await ask(zoe, paula.id, { startsAt: T });
    await saveCard(draft.booking.id);
    const waiting = await B.finishCardStep({ bookingId: draft.booking.id, customerId: zoe.id, now });
    const card = waiting.stripePaymentMethodId;
    check("before: a paid request with its card saved waits for her answer", waiting.stage === "waiting" && card !== null);
    const P = plus(at(6, 9), 35);
    check("before: 9:35 the next day is a time anyone can ask her for", await isOpen(paula.id, P));
    const kept = await propose(paula, waiting.id, P);
    check("proposed: the request has ended, the proposal expires 24 hours on, and nobody else can ask for that time", (await booking(waiting.id)).endedReason === PASSED_OVER.proposed && kept.expiresAt?.getTime() === now.getTime() + DAY && !(await isOpen(paula.id, P)) && (await busy(zoe.id)).length === 0);
    await removeSavedCards(new Date(), waiting.id);
    const cleaned = await booking(waiting.id);
    const atStripe = await stripe().paymentMethods.retrieve(card!);
    // The card joined her cards when she typed it (plans/121-saved-cards.md): the request forgets it, and it stays hers at Stripe.
    const [inList] = await db.select().from(schema.savedCards).where(eq(schema.savedCards.stripePaymentMethodId, card!));
    check("the card typed for the old request is hers to keep: the usual clean-up takes it from the request, and leaves it in her cards and at Stripe", cleaned.stripePaymentMethodId === null && cleaned.stripeSetupIntentId === null && atStripe.customer !== null && inList?.userId === zoe.id && inList.removedAt === null, `${cleaned.stripePaymentMethodId} ${atStripe.customer}`);

    const next = await ask(zoe, paula.id, { kept: kept.id });
    check("booking the proposal first needs a card: $20.00 for the 30 minutes she asked for, at the host's usual price", next.booking.stage === "card" && Boolean(next.clientSecret) && next.booking.totalCents === 2000 && next.booking.lengthMinutes === 30 && next.booking.startsAt.getTime() === P.getTime());
    await saveCard(next.booking.id);
    const done = await B.finishCardStep({ bookingId: next.booking.id, customerId: zoe.id, now });
    const [payment] = await db.select().from(schema.payments).where(eq(schema.payments.callId, done.callId ?? randomUUID()));
    check("when the card is saved the call is fixed, with no step by the host, and its payment record waits for the hold", done.stage === "accepted" && done.callId !== null && payment?.bookedCents === 2000 && payment.status === "awaiting_payment" && (await keptRow(kept.id)).endedHow === "booked", `${done.stage} ${done.endedReason}`);

    console.log("   …24 hours pass while she is at the card step");
    const second = (await ask(zoe, paula.id, { startsAt: plus(at(5, 9), 35) })).booking;
    await saveCard(second.id);
    await B.finishCardStep({ bookingId: second.id, customerId: zoe.id, now });
    const P2 = plus(at(7, 9), 35);
    const kept2 = await propose(paula, second.id, P2);
    const atCard = (await ask(zoe, paula.id, { kept: kept2.id })).booking;
    check("while it is open she is at the card step, the request's page asks for the card, and the time is closed to others", atCard.stage === "card" && !(await K.keptTimeOver(kept2.id, now)) && !(await isOpen(paula.id, P2)));
    check("a minute before the 24 hours are over it can still be booked", (await B.keptTimeToBook(db, { keptTimeId: kept2.id, customerId: zoe.id, offer: await offerOf(paula.id), now: plus(now, 24 * 60 - 1) })) !== null);
    await saveCard(atCard.id);
    const late = await B.finishCardStep({ bookingId: atCard.id, customerId: zoe.id, now: A_DAY_ON });
    check("after 24 hours the saved card books nothing: the request ends at its card step, with the reason", late.stage === "ran_out" && late.endedReason === NOT_OPEN && late.callId === null && (await db.select().from(schema.busyEntries).where(eq(schema.busyEntries.bookingId, late.id))).length === 0, `${late.stage} ${late.endedReason}`);
    check("the request's page is told the kept time is over, and a new try is refused", (await K.keptTimeOver(kept2.id, A_DAY_ON)) && (await B.keptTimeToBook(db, { keptTimeId: kept2.id, customerId: zoe.id, offer: await offerOf(paula.id), now: A_DAY_ON })) === null);
    // (The link itself is opened as the customer, before and after the expiry, in scripts/home-check.ts.)
    check("the rule the booking page asks gave the time a day earlier and gives none now, and her page no longer shows it to the customer", (await bookable(kept2.id, zoe, paula.id)) && (await K.keptTimesFor(zoe.id, await offerOf(paula.id), now)).some((k) => k.id === kept2.id) && (await K.keptTimesFor(zoe.id, await offerOf(paula.id), A_DAY_ON)).length === 0);
    check("the slot is open to others again, it holds nothing of her time, and it is off her list", (await B.openTimes(await offerOf(paula.id), 30, A_DAY_ON)).some((open) => open.getTime() === P2.getTime()) && !(await B.takenAsHost(db, paula.id, A_DAY_ON)).some((taken) => taken.start.getTime() === P2.getTime()) && (await K.keptTimesOfHost(paula.id, A_DAY_ON)).length === 0);
    check("nothing ended it and nothing was sent: the row is simply no longer open, and it can no longer be removed", (await keptRow(kept2.id)).endedAt === null && !(await message(`kept-time:${kept2.id}:removed`)) && (await refusal(K.removeKeptTime({ hostId: paula.id, keptTimeId: kept2.id, now: A_DAY_ON }))) === KEPT_WORDS.notThere);
  });

  // ------------------------------------------------------------------------
  // Taking away exactly what this run made
  // ------------------------------------------------------------------------
  async function wipe() {
    const quiet = async (step: () => Promise<unknown>) =>
      step().catch((error) => {
        cleanUpFailures++;
        console.log(`   (clean-up: ${error instanceof Error ? error.message.split("\n")[0] : error})`);
      });
    const ids = async (rows: Promise<Array<{ id: string }>>) => (await rows).map((row) => row.id);
    const people = await ids(db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, MINE)));
    if (people.length === 0) return;
    const theirs = <T extends { hostId: unknown; customerId: unknown }>(table: T) => or(like(table.hostId as typeof schema.calls.hostId, MINE), like(table.customerId as typeof schema.calls.customerId, MINE));
    const calls = await ids(db.select({ id: schema.calls.id }).from(schema.calls).where(theirs(schema.calls)));
    const bookings = await db.select({ id: schema.bookings.id, card: schema.bookings.stripePaymentMethodId }).from(schema.bookings).where(theirs(schema.bookings));
    const memberships = await ids(db.select({ id: schema.memberships.id }).from(schema.memberships).where(theirs(schema.memberships)));
    const months = memberships.length > 0 ? await db.select().from(schema.membershipMonths).where(inArray(schema.membershipMonths.membershipId, memberships)) : [];
    const monthIds = months.map((month) => month.id);

    // Stripe's test area first: nothing stays held, no saved card stays, and the test customers go.
    for (const month of months) if (month.stripePaymentIntentId) await quiet(() => stripe().paymentIntents.cancel(month.stripePaymentIntentId!));
    for (const { card } of bookings) if (card) await quiet(() => stripe().paymentMethods.detach(card));
    for (const row of await db.select().from(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, MINE))) await quiet(() => stripe().customers.del(row.stripeCustomerId));

    const payments = await ids(db.select({ id: schema.payments.id }).from(schema.payments).where(or(calls.length > 0 ? inArray(schema.payments.callId, calls) : undefined, monthIds.length > 0 ? inArray(schema.payments.monthId, monthIds) : undefined, eq(schema.payments.id, randomUUID()))));
    if (payments.length > 0) {
      await quiet(() => db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.paymentId, payments)));
      await quiet(() => db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.paymentId, payments)));
      await quiet(() => db.delete(schema.payments).where(inArray(schema.payments.id, payments)));
    }
    if (bookings.length > 0) {
      const bookingIds = bookings.map((row) => row.id);
      await quiet(() => db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds)));
      await quiet(() => db.delete(schema.bookingCards).where(inArray(schema.bookingCards.bookingId, bookingIds)));
      await quiet(() => db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds)));
    }
    await quiet(() => db.delete(schema.keptTimes).where(theirs(schema.keptTimes)));
    if (calls.length > 0) {
      await quiet(() => db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls)));
      await quiet(() => db.delete(schema.callExtensions).where(inArray(schema.callExtensions.callId, calls)));
      await quiet(() => db.delete(schema.calls).where(inArray(schema.calls.id, calls)));
    }
    if (memberships.length > 0) {
      if (monthIds.length > 0) {
        await quiet(() => db.delete(schema.ledgerEntries).where(inArray(schema.ledgerEntries.monthId, monthIds)));
        await quiet(() => db.delete(schema.moneyOperations).where(inArray(schema.moneyOperations.monthId, monthIds)));
      }
      await quiet(() => db.update(schema.memberships).set({ currentMonthId: null, agreementId: null, offerMonthId: null }).where(inArray(schema.memberships.id, memberships)));
      if (monthIds.length > 0) await quiet(() => db.delete(schema.membershipMonths).where(inArray(schema.membershipMonths.id, monthIds)));
      await quiet(() => db.delete(schema.membershipCards).where(inArray(schema.membershipCards.membershipId, memberships)));
      await quiet(() => db.delete(schema.membershipAgreements).where(inArray(schema.membershipAgreements.membershipId, memberships)));
      await quiet(() => db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.membershipId, memberships)));
      await quiet(() => db.delete(schema.memberships).where(inArray(schema.memberships.id, memberships)));
    }
    const steps: Array<() => Promise<unknown>> = [
      () => db.delete(schema.membershipOffers).where(like(schema.membershipOffers.hostId, MINE)),
      () => db.delete(schema.messages).where(like(schema.messages.userId, MINE)),
      () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `keptcheck-${RUN}-%`)),
      () => db.delete(schema.blocks).where(or(like(schema.blocks.blockerId, MINE), like(schema.blocks.blockedId, MINE))),
      () => db.delete(schema.identityChecks).where(like(schema.identityChecks.userId, MINE)),
      () => db.delete(schema.dayHours).where(like(schema.dayHours.hostId, MINE)),
      () => db.delete(schema.weeklyHours).where(like(schema.weeklyHours.hostId, MINE)),
      () => db.delete(schema.hostCalendars).where(like(schema.hostCalendars.userId, MINE)),
      () => db.delete(schema.hostSettings).where(like(schema.hostSettings.userId, MINE)),
      () => db.delete(schema.hostProfiles).where(like(schema.hostProfiles.userId, MINE)),
      () => db.delete(schema.stripeCustomers).where(like(schema.stripeCustomers.userId, MINE)),
      () => db.delete(schema.session).where(like(schema.session.userId, MINE)),
      () => db.delete(schema.user).where(like(schema.user.id, MINE)),
    ];
    for (const step of steps) await quiet(step);
  }

  // ------------------------------------------------------------------------
  // Running
  // ------------------------------------------------------------------------
  // The journeys ask for calls: "no new requests" is off for them, and put back as it was at the end.
  const before = await switches();
  try {
    if (before.requestsOff) await setSwitches({ requestsOff: false });
    for (const [index, [title, run]] of journeys.entries()) {
      console.log(`\n${index + 1}. ${title}`);
      try {
        await run();
      } catch (error) {
        check("the journey ran to its end", false, error instanceof Error ? `${error.message}\n${error.stack}` : String(error));
      }
    }
  } finally {
    if (before.requestsOff) await setSwitches({ requestsOff: true });
    await wipe();
  }
  const left = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.id, MINE))).length + (await db.select({ id: schema.keptTimes.id }).from(schema.keptTimes).where(or(like(schema.keptTimes.hostId, MINE), like(schema.keptTimes.customerId, MINE)))).length;
  console.log("\nAfterwards");
  check("everything this run made was deleted again", cleanUpFailures === 0 && left === 0, `${cleanUpFailures} step(s) failed, ${left} row(s) left`);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
