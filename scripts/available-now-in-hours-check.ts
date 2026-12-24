/**
 * Testing tool: told when she is "Available now", inside the hours he marked
 * (plans/160-available-now-in-my-hours.md), against a local database. It makes its own people and its own
 * free hosts, so no money and no Stripe are involved.
 *
 * It works with a pretend "now" (the next Monday, 9 AM in Los Angeles) and keeps the helper's round to its own
 * hosts. It switches the founder's switches off and on again, so it only runs on a database whose name ends in
 * "_check".
 *
 * Not covered here: the row as the website and the apps draw it (looked at by hand), and the sending itself
 * (the look before it goes is asked directly). The rule's plain logic is in src/lib/waits/rules.test.ts.
 *
 * Usage: DATABASE_URL=postgres://…/…_check npx tsx --conditions=react-server scripts/available-now-in-hours-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;
const MINUTE = 60_000;
const SECOND = 1000;
const DAY = 24 * HOUR;
const LA = "America/Los_Angeles";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail !== "" && !ok ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  if (!new URL(process.env.DATABASE_URL ?? "").pathname.endsWith("_check")) throw new Error('This script only runs on a database whose name ends in "_check".');
  const { db, schema } = await import("../src/db");
  const B = await import("../src/lib/booking/bookings");
  const { setAvailableNow } = await import("../src/lib/booking/now");
  const { NOW } = await import("../src/lib/booking/now-rules");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { markAt, markOf } = await import("../src/lib/home/wait-hours");
  const { WAIT } = await import("../src/lib/waits/rules");
  const { noticeWords } = await import("../src/lib/notifications/phone-words");
  const W = await import("../src/lib/waits/waits");
  const waits = schema.timeWaits;

  // The pretend now: the next Monday, 9 AM in Los Angeles, at least a day from the real clock.
  let base = Math.ceil((Date.now() + DAY) / HOUR) * HOUR;
  while (markAt(base, LA) !== markOf(1, 9)) base += HOUR;
  const at = (ms: number) => new Date(base + ms);

  const made: string[] = [];
  async function person(name: string, phone = true) {
    const id = `an-${RUN}-${name}`;
    const email = `nowhours-${RUN}-${name}@example.test`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: LA });
    // Test people have passed the identity check (a first call needs it, and so does switching "Available now" on).
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_nowhours_${randomUUID()}`, status: "verified", adult: true, verifiedName: `Check ${name}`, checkedAt: stamp });
    if (phone) await db.insert(schema.appPhones).values({ userId: id, sessionId: `nowhours-${RUN}-${name}`, address: `ExponentPushToken[nowhours-${RUN}-${name}]`, platform: "ios" });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  /** A free, approved host in Los Angeles who offers 30 minutes and is open on Tuesdays at 10 (a host with no hours cannot be asked at all). */
  async function host(name: string) {
    const p = await person(name, false);
    const handle = `an${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: 0, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: p.id }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: LA, lengths: "30", noticeMinutes: 10, horizonWeeks: 2, breakMinutes: 0 });
    await db.insert(schema.weeklyHours).values({ hostId: p.id, weekday: 2, startMinute: 10 * 60, endMinute: 11 * 60 });
    return { ...p, handle, displayName: `Host ${name}` };
  }
  const save = (customer: { id: string }, to: { handle: string }, marks: number[], now: Date) => W.saveWait({ customerId: customer.id, handle: to.handle, marks, timeZone: LA, lengthMinutes: 30, now });
  const on = (hostId: string, now: Date) => setAvailableNow({ hostId, on: true, now });
  const off = (hostId: string, now: Date) => setAvailableNow({ hostId, on: false, now });
  /**
   * Her page says "still here" every few seconds; without it she counts as gone after 15 seconds. This run jumps
   * minutes ahead between looks, so the sign of life is written straight onto her row (a real one cannot bring
   * back a stretch that has already gone quiet).
   */
  const here = (hostId: string, now: Date) => db.update(schema.hostCalendars).set({ availableSeenAt: now }).where(eq(schema.hostCalendars.userId, hostId));
  const periodOf = async (hostId: string) => (await db.select({ period: schema.hostCalendars.availablePeriod }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId)))[0]?.period ?? null;
  const noticesTo = async (userId: string) => db.select().from(schema.phoneNotices).where(and(eq(schema.phoneNotices.userId, userId), eq(schema.phoneNotices.kind, "host_available")));
  const rowFor = async (customerId: string, now: Date) => (await W.availableNowFor(customerId, now)).map((host) => host.handle).join();
  /** A request for a call now of the past, written by hand: for the limits that count them. */
  const pastTry = (customerId: string, hostId: string, now: Date, values: Record<string, unknown>) =>
    db.insert(schema.bookings).values({ hostId, customerId, startsAt: now, endsAt: new Date(now.getTime() + 15 * MINUTE), lengthMinutes: 15, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", source: "now", stage: "taken_back", requestKey: randomUUID(), ...values });

  const MON_9 = markOf(1, 9);
  const MON_10 = markOf(1, 10);
  const MON_14 = markOf(1, 14);
  const TUE_10 = markOf(2, 10);

  // The founder's switches are put back at the end as they were found.
  const was = await switches();
  await setSwitches({ timeWaitsOff: false, requestsOff: false, appAvailableNow: true });

  try {
    const maya = await host("maya");
    const only = { hostIds: [maya.id] };
    const round = (now: Date) => W.runNowRound(now, only);

    // ----------------------------------------------------------------------
    console.log("\n1. Sam marked Monday 9 to 11; Maya is not available");
    const sam = await person("sam");
    await save(sam, maya, [MON_9, MON_10, TUE_10], at(0));
    check("no row on his home page", (await rowFor(sam.id, at(MINUTE))) === "");
    check("the round writes nothing", (await round(at(MINUTE))) === 0 && (await noticesTo(sam.id)).length === 0);

    // ----------------------------------------------------------------------
    console.log("\n2. Maya switches on at 9:05");
    const leo = await person("leo");
    await save(leo, maya, [MON_14], at(0));
    const priya = await person("priya", false);
    await save(priya, maya, [MON_9], at(0));
    await on(maya.id, at(5 * MINUTE));
    const first = await periodOf(maya.id);
    const t = 5 * MINUTE + 5 * SECOND;
    check("the row is on Sam's home page at once, and leads to her page", (await rowFor(sam.id, at(t))) === maya.handle);
    check("Leo marked Monday afternoon only: no row", (await rowFor(leo.id, at(t))) === "");
    check("Priya marked this hour and has no phone: the row is hers too", (await rowFor(priya.id, at(t))) === maya.handle);
    // The row's "×" (rule 5; the founder, 24 December 2026): put away for this stretch of hers, and only for the one who pressed.
    check('Priya presses "×": a row is put away, hers is gone, and Sam keeps his', (await W.hideAvailableNow(priya.id, maya.handle)) === true && (await rowFor(priya.id, at(t))) === "" && (await rowFor(sam.id, at(t))) === maya.handle);
    check('pressed twice, it is still away', (await W.hideAvailableNow(priya.id, maya.handle)) === true && (await rowFor(priya.id, at(t))) === "");
    check('a "×" for a handle nobody has, or from someone who marked no hours for her, puts nothing away', !(await W.hideAvailableNow(sam.id, `nobody-${RUN}`)) && !(await W.hideAvailableNow(maya.id, maya.handle)) && (await rowFor(sam.id, at(t))) === maya.handle);
    check("her hours are as she marked them: only the row was put away", JSON.stringify((await db.select({ hours: schema.timeWaits.hours }).from(schema.timeWaits).where(eq(schema.timeWaits.customerId, priya.id)))[0]?.hours) === JSON.stringify([MON_9]));
    check("the round writes one notification, for Sam alone", (await round(at(t))) === 1 && (await noticesTo(leo.id)).length === 0 && (await noticesTo(priya.id)).length === 0);
    let sams = await noticesTo(sam.id);
    // (A notification is stamped by the database's own clock; this run's pretend clock is days ahead of it.)
    await db.update(schema.phoneNotices).set({ createdAt: at(t) }).where(eq(schema.phoneNotices.userId, sam.id));
    check("it is about her and the stretch she is available in", sams.length === 1 && sams[0].aboutId === maya.id && sams[0].variant === first && first !== null);
    check("it is held for a minute", sams[0]?.notBefore.getTime() === base + t + WAIT.nowHoldMs, sams[0]?.notBefore.toISOString());
    check("it runs out when his hours end, at 11", sams[0]?.expiresAt?.getTime() === base + 2 * HOUR, sams[0]?.expiresAt?.toISOString());
    check("on a locked screen it names nobody", noticeWords("host_available").body === "A host you asked about is available now." && !noticeWords("host_available").body.includes("Maya"));
    check("the next round writes nothing more: one stretch, one notification", (await round(at(t + 20 * SECOND))) === 0 && (await noticesTo(sam.id)).length === 1);
    await here(maya.id, at(t + 55 * SECOND));
    check("a minute later it is still true, and goes", await W.nowNoticeStillSo(sam.id, maya.id, first, at(t + 60 * SECOND)));
    check("a touch on it leads to her page", (await W.hostHandleForNow(sam.id, maya.id)) === maya.handle);

    // ----------------------------------------------------------------------
    console.log("\n3. She switches off, and on again");
    await off(maya.id, at(10 * MINUTE));
    check("the row goes with her switch", (await rowFor(sam.id, at(10 * MINUTE + SECOND))) === "");
    check('while she is off there is nothing for a "×" to put away', !(await W.hideAvailableNow(sam.id, maya.handle)));
    check("a notification that was still held would not go", !(await W.nowNoticeStillSo(sam.id, maya.id, first, at(10 * MINUTE + SECOND))));
    check("touched late, it still opens her page", (await W.hostHandleForNow(sam.id, maya.id)) === maya.handle);
    // The first one never reached him (she was off again inside the minute): it does not count against the one a day.
    await db.update(schema.phoneNotices).set({ status: "not_wanted" }).where(eq(schema.phoneNotices.id, sams[0].id));
    await on(maya.id, at(12 * MINUTE));
    const second = await periodOf(maya.id);
    check("switching on again is a new stretch", second !== null && second !== first);
    check('the row Priya put away is back: her "×" was for the stretch before', (await rowFor(priya.id, at(12 * MINUTE + SECOND))) === maya.handle);
    // Sam puts this stretch's row away. Only the row: the round below still tells him, and the third stretch brings the row back.
    check('Sam presses "×" in the new stretch: his row is put away', (await W.hideAvailableNow(sam.id, maya.handle)) === true && (await rowFor(sam.id, at(12 * MINUTE + SECOND))) === "");
    check("the old notification is not true for the new stretch", !(await W.nowNoticeStillSo(sam.id, maya.id, first, at(12 * MINUTE + SECOND))));
    check("one that never reached him does not count: he is told for the new stretch", (await round(at(12 * MINUTE + 5 * SECOND))) === 1 && (await noticesTo(sam.id)).length === 2);
    // Dropped again in this same stretch (he was in a call just then): written once more, and a third time, and then no more.
    const dropAll = () => db.update(schema.phoneNotices).set({ status: "not_wanted" }).where(and(eq(schema.phoneNotices.userId, sam.id), eq(schema.phoneNotices.variant, second!)));
    await dropAll();
    await here(maya.id, at(13 * MINUTE));
    check("dropped before it went, in the same stretch: written again under a key of its own", (await round(at(13 * MINUTE + SECOND))) === 1 && new Set((await noticesTo(sam.id)).filter((notice) => notice.variant === second).map((notice) => notice.eventKey)).size === 2);
    await dropAll();
    await here(maya.id, at(14 * MINUTE));
    await round(at(14 * MINUTE + SECOND));
    await dropAll();
    await here(maya.id, at(15 * MINUTE));
    check(`after ${WAIT.nowTries} tries in one stretch nothing more is written`, (await round(at(15 * MINUTE + SECOND))) === 0 && (await noticesTo(sam.id)).filter((notice) => notice.variant === second).length === WAIT.nowTries);
    sams = await noticesTo(sam.id);
    const taken = sams.filter((notice) => notice.variant === second).at(-1)!;
    await db.update(schema.phoneNotices).set({ status: "taken", createdAt: at(12 * MINUTE + 5 * SECOND) }).where(eq(schema.phoneNotices.id, taken.id));
    await off(maya.id, at(20 * MINUTE));
    await on(maya.id, at(30 * MINUTE));
    check("a third stretch the same morning: the row is back", (await rowFor(sam.id, at(30 * MINUTE + SECOND))) === maya.handle);
    check("but no second notification inside 24 hours", (await round(at(30 * MINUTE + 5 * SECOND))) === 0 && (await noticesTo(sam.id)).length === 1 + WAIT.nowTries);
    // Tuesday 10:05, in his Tuesday hour, 25 hours after the one that reached him.
    await off(maya.id, at(40 * MINUTE));
    await on(maya.id, at(25 * HOUR + 5 * MINUTE));
    check("the next day, in his hours again, he is told again", (await round(at(25 * HOUR + 5 * MINUTE + 5 * SECOND))) === 1 && (await noticesTo(sam.id)).length === 2 + WAIT.nowTries);
    await off(maya.id, at(25 * HOUR + 10 * MINUTE));

    // ----------------------------------------------------------------------
    console.log("\n4. Her hour is not his hour: she is still on when his hours begin");
    const ines = await person("ines");
    await save(ines, maya, [MON_10], at(0));
    await on(maya.id, at(7 * DAY + 50 * MINUTE));
    check("at 9:50 Ines has no row and no notification", (await rowFor(ines.id, at(7 * DAY + 50 * MINUTE + SECOND))) === "" && (await round(at(7 * DAY + 50 * MINUTE + 5 * SECOND))) >= 0 && (await noticesTo(ines.id)).length === 0);
    await here(maya.id, at(7 * DAY + HOUR + 55 * SECOND));
    check("at 10:01, with Maya still on, the row is there", (await rowFor(ines.id, at(7 * DAY + HOUR + MINUTE))) === maya.handle);
    await round(at(7 * DAY + HOUR + MINUTE));
    check("and the round finds her", (await noticesTo(ines.id)).length === 1 && (await noticesTo(ines.id))[0].expiresAt?.getTime() === base + 7 * DAY + 2 * HOUR);

    // ----------------------------------------------------------------------
    console.log("\n5. Someone who could not call her is not told");
    const T = 7 * DAY + HOUR + 2 * MINUTE;
    const fresh = async (name: string) => {
      const one = await person(name);
      await save(one, maya, [MON_10], at(0));
      return one;
    };
    const look = async (customerId: string) => {
      await here(maya.id, at(T));
      return rowFor(customerId, at(T + SECOND));
    };
    const ned = await fresh("ned");
    check("Ned can call her: the row is there", (await look(ned.id)) === maya.handle);
    await pastTry(ned.id, maya.id, at(T - 5 * MINUTE), { stage: "declined", endedReason: B.DECLINED_BY_HOST, endedAt: at(T - 5 * MINUTE) });
    check("she said no to him five minutes ago: no row", (await look(ned.id)) === "");
    check("and no notification", (await round(at(T + 2 * SECOND))) >= 0 && (await noticesTo(ned.id)).length === 0);
    await here(maya.id, at(T + 11 * MINUTE));
    check(`${NOW.cooldownMinutes} minutes after her "no" the row is back`, NOW.cooldownMinutes === 15 && (await rowFor(ned.id, at(T + 11 * MINUTE + SECOND))) === maya.handle);

    const olga = await fresh("olga");
    const other = await host("other");
    await pastTry(olga.id, other.id, at(T), { stage: "waiting", respondBy: at(T + 2 * MINUTE) });
    check("a request of Olga's for a call now waits with another host: no row", (await look(olga.id)) === "");

    const pat = await fresh("pat");
    await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: pat.id });
    check("Maya blocked Pat: no row, and a touched notification opens nothing", (await look(pat.id)) === "" && (await W.hostHandleForNow(pat.id, maya.id)) === null);

    const quin = await fresh("quin");
    const offer = await B.offerOf(maya.id);
    const tuesday = (await B.openTimes(offer!, 30, at(T)))[0];
    await B.askForCall({ customer: quin, hostId: maya.id, startsAt: tuesday, lengthMinutes: 30, note: "check", requestKey: randomUUID(), agreedToCardTerms: true, seen: { pricePer15Cents: offer!.pricePer15Cents, freeCancelMinutes: offer!.freeCancelMinutes }, now: at(T) });
    check("a request of Quin's waits for her answer: no row", (await look(quin.id)) === "");

    const rae = await fresh("rae");
    const [call] = await db.insert(schema.bookings).values({ hostId: other.id, customerId: rae.id, startsAt: at(T - 10 * MINUTE), endsAt: at(T + 20 * MINUTE), lengthMinutes: 30, breakMinutes: 0, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", source: "customer", stage: "accepted", requestKey: randomUUID() }).returning({ id: schema.bookings.id });
    await db.insert(schema.busyEntries).values({ bookingId: call.id, userId: rae.id, startsAt: at(T - 10 * MINUTE), endsAt: at(T + 20 * MINUTE) });
    check("Rae is in a call of her own: no row", (await look(rae.id)) === "");

    const uma = await fresh("uma");
    await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, uma.id));
    check("Uma has not passed the ID check a call that is not paid for needs: no row", (await look(uma.id)) === "");

    // ----------------------------------------------------------------------
    console.log("\n6. Her page is hidden; the switches");
    const tom = await fresh("tom");
    check("Tom has the row", (await look(tom.id)) === maya.handle);
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, maya.id));
    check("her page hidden: no row, and a touched notification opens nothing", (await look(tom.id)) === "" && (await W.hostHandleForNow(tom.id, maya.id)) === null);
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, maya.id));
    const period = await periodOf(maya.id);
    try {
      await setSwitches({ appAvailableNow: false });
      await here(maya.id, at(T));
      check('the apps\' "Available now" switched off: no notification is written, and none goes', (await round(at(T + SECOND))) === 0 && (await noticesTo(tom.id)).length === 0 && !(await W.nowNoticeStillSo(tom.id, maya.id, period, at(T + SECOND))));
      check("the website's row stays", (await rowFor(tom.id, at(T + SECOND))) === maya.handle);
      await setSwitches({ appAvailableNow: true, timeWaitsOff: true });
      check('"Notify me" switched off: no row, no notification', (await look(tom.id)) === "" && (await round(at(T + SECOND))) === 0 && !(await W.nowNoticeStillSo(tom.id, maya.id, period, at(T + SECOND))));
      await setSwitches({ timeWaitsOff: false, requestsOff: true });
      check("requests switched off: no row, no notification", (await look(tom.id)) === "" && (await round(at(T + SECOND))) === 0);
    } finally {
      await setSwitches({ timeWaitsOff: false, requestsOff: false, appAvailableNow: true });
    }
    await here(maya.id, at(T));
    check("switched on again: Tom is told", (await round(at(T + SECOND))) >= 1 && (await noticesTo(tom.id)).length === 1);
    await W.stopWait({ customerId: tom.id, hostId: maya.id });
    check("he presses Stop: no row, and the held notification does not go", (await look(tom.id)) === "" && !(await W.nowNoticeStillSo(tom.id, maya.id, period, at(T + 2 * SECOND))));
    check("touched all the same, it still opens her page", (await W.hostHandleForNow(tom.id, maya.id)) === maya.handle);
    // (What the phone apps' home screen is sent, part 2, is looked at in scripts/app-home-check.ts, section 13.)
  } finally {
    // What this run made is removed, so the next run starts clean. (People are left as test data, like the other booking scripts do.)
    if (made.length) {
      await db.delete(waits).where(or(inArray(waits.customerId, made), inArray(waits.hostId, made)));
      const ids = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, made), inArray(schema.bookings.hostId, made)))).map((b) => b.id);
      if (ids.length) {
        await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, ids));
        await db.delete(schema.bookings).where(inArray(schema.bookings.id, ids));
      }
      await db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made));
      await db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, made));
      await db.delete(schema.messages).where(inArray(schema.messages.userId, made));
      await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, made), inArray(schema.blocks.blockedId, made)));
      await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, made));
      await db.update(schema.hostCalendars).set({ availableUntil: null, availableSeenAt: null, availablePeriod: null, availablePlace: null }).where(inArray(schema.hostCalendars.userId, made));
      await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(inArray(schema.hostProfiles.userId, made));
    }
    await setSwitches({ timeWaitsOff: was.timeWaitsOff, requestsOff: was.requestsOff, appAvailableNow: was.appAvailableNow });
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
