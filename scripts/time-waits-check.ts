/**
 * Testing tool: "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md), against a local
 * database. It makes its own people and its own free hosts, so no money and no Stripe are involved.
 *
 * It works with a pretend "now" (the next Monday, 9 AM in Los Angeles) and keeps the helper's round to
 * its own hosts. It switches the founder's switch off and on again and closes accounts of its own, so
 * it only runs on a database whose name ends in "_check".
 *
 * Not covered here: a member and hours for members only (a membership needs a paid host with a payout
 * account). The rule itself is in src/lib/waits/rules.test.ts.
 *
 * Usage: DATABASE_URL=postgres://…/…_check npx tsx --conditions=react-server scripts/time-waits-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const HOUR = 3_600_000;
const MINUTE = 60_000;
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
  // The email's postal address is this script's own to set: it starts with none.
  delete process.env.TIME_OPENS_EMAILS_ADDRESS;
  const { db, schema } = await import("../src/db");
  const B = await import("../src/lib/booking/bookings");
  const { cancelCall } = await import("../src/lib/payments/cancel");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  const { unsubscribeTokenFor } = await import("../src/lib/notifications/unsubscribe");
  const { markAt, markOf, WAIT_HOURS } = await import("../src/lib/home/wait-hours");
  const { WAIT_REFUSALS } = await import("../src/lib/waits/refusal-words");
  const { say } = await import("../src/lib/home/say");
  const { NO_ADDRESS_YET, readWaitKey } = await import("../src/lib/waits/rules");
  const W = await import("../src/lib/waits/waits");
  const N = await import("../src/lib/waits/numbers");
  const waits = schema.timeWaits;

  // The pretend now: the next Monday, 9 AM in Los Angeles, at least a day from the real clock.
  let base = Math.ceil((Date.now() + DAY) / HOUR) * HOUR;
  while (markAt(base, LA) !== markOf(1, 9)) base += HOUR;
  const at = (ms: number) => new Date(base + ms);

  const made: string[] = [];
  async function person(name: string) {
    const id = `tw-${RUN}-${name}`;
    const email = `timewaits-${RUN}-${name}@example.test`;
    const stamp = new Date();
    await db.insert(schema.user).values({ id, name: `Check ${name}`, email, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: TERMS_VERSION, timeZone: LA });
    // Test people have passed the identity check (a first call needs it).
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_timewaits_${randomUUID()}`, status: "verified", adult: true, verifiedName: `Check ${name}`, checkedAt: stamp });
    made.push(id);
    return { id, name: `Check ${name}`, email };
  }
  /** Weekly hours of a host: a weekday (1 Monday to 7 Sunday) and an hour, open for that one hour. */
  const openHour = (hostId: string, weekday: number, hour: number) => db.insert(schema.weeklyHours).values({ hostId, weekday, startMinute: hour * 60, endMinute: hour * 60 + 60 });
  const closeHour = (hostId: string, weekday: number, hour: number) => db.delete(schema.weeklyHours).where(and(eq(schema.weeklyHours.hostId, hostId), eq(schema.weeklyHours.weekday, weekday), eq(schema.weeklyHours.startMinute, hour * 60)));
  /** A free, approved host in Los Angeles who offers 30 minutes, with no hours yet. */
  async function host(name: string, horizonWeeks = 2) {
    const p = await person(name);
    const handle = `tw${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: p.id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: 0, status: "approved", usConfirmedAt: new Date() });
    await db.insert(schema.hostSettings).values({ userId: p.id }).onConflictDoNothing();
    await db.insert(schema.hostCalendars).values({ userId: p.id, timeZone: LA, lengths: "30", noticeMinutes: 10, horizonWeeks, breakMinutes: 0 });
    return { ...p, handle, displayName: `Host ${name}` };
  }
  const waitRow = async (customerId: string, hostId: string) => (await db.select().from(waits).where(and(eq(waits.customerId, customerId), eq(waits.hostId, hostId))))[0];
  const messagesTo = async (userId: string) => (await db.select().from(schema.messages).where(eq(schema.messages.userId, userId))).filter((message) => readWaitKey(message.key) !== null);
  const emailsTo = async (email: string) => db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.dedupeKey, "time-wait:%")));
  const noticesTo = async (userId: string) => db.select().from(schema.phoneNotices).where(and(eq(schema.phoneNotices.userId, userId), eq(schema.phoneNotices.variant, "time_opened")));
  const save = (customer: { id: string }, to: { handle: string }, marks: number[], now: Date, waitId?: string) => W.saveWait({ customerId: customer.id, handle: to.handle, marks, timeZone: LA, lengthMinutes: 30, now, waitId });
  /** What a refused save said, or null when it went through. */
  const refusal = async (work: Promise<unknown>) => {
    const error = await work.then(() => null).catch((e) => e);
    if (error === null) return null;
    if (error instanceof W.WaitError) return error.message;
    throw error;
  };
  const ask = async (customer: { id: string; name: string; email: string }, hostId: string, startsAt: Date, now: Date) => {
    const offer = await B.offerOf(hostId);
    const seen = { pricePer15Cents: offer?.pricePer15Cents ?? -1, freeCancelMinutes: offer?.freeCancelMinutes ?? -1 };
    return B.askForCall({ customer, hostId, startsAt, lengthMinutes: 30, note: "check", requestKey: randomUUID(), agreedToCardTerms: true, seen, now });
  };

  const WED_2 = markOf(3, 14);
  const THU_4 = markOf(4, 16);
  const FRI_10 = markOf(5, 10);
  const SAT_9 = markOf(6, 9);
  const SUN_9 = markOf(7, 9);

  // The founder's switch is put back at the end as it was found.
  const switchWas = (await switches()).timeWaitsOff;
  await setSwitches({ timeWaitsOff: false });

  try {
    const maya = await host("maya");
    const only = { hostIds: [maya.id] };
    const round = (now: Date, hosts = only) => W.runWaitRound(now, hosts);
    await openHour(maya.id, 2, 10);

    // ----------------------------------------------------------------------
    console.log("\n1. Bob marks an hour in which Maya has nothing open; then she opens it");
    const bob = await person("bob");
    await db.insert(schema.appPhones).values({ userId: bob.id, sessionId: `timewaits-${RUN}`, address: `ExponentPushToken[timewaits-${RUN}-bob]`, platform: "ios" });
    await save(bob, maya, [WED_2], at(0));
    let row = await waitRow(bob.id, maya.id);
    check("his hours are saved, with the clock they were marked on and the call length", Boolean(row) && row.hours.join() === String(WED_2) && row.timeZone === LA && row.lengthMinutes === 30);
    check("nothing is open in his hour yet: he knows of no time", row.knownStarts.length === 0);
    check("a round tells nobody", (await round(at(5 * MINUTE))) === 0 && (await messagesTo(bob.id)).length === 0);
    await openHour(maya.id, 3, 14);
    const open = await B.openTimes((await B.offerOf(maya.id))!, 30, at(10 * MINUTE));
    const wednesdays = open.filter((start) => markAt(start.getTime(), LA) === WED_2);
    check("Maya's new hour shows on her calendar", wednesdays.length >= 2, wednesdays.length);
    check("the next round tells him", (await round(at(10 * MINUTE))) === 1);
    const bobMessages = await messagesTo(bob.id);
    check("one message, however many times opened", bobMessages.length === 1 && bobMessages[0].subject === `${maya.displayName} has ${wednesdays.length} times open`, bobMessages[0]?.subject);
    check("the message leads to her page", bobMessages[0]?.path === `/h/${maya.handle}`);
    const bobEmails = await emailsTo(bob.email);
    check("with no postal address no email is written at all: the words stay as the message", bobEmails.length === 0, bobEmails.length);
    check("the message inside the app carries no such link", !bobMessages[0]?.body.includes("unsubscribe"));
    const bobNotices = await noticesTo(bob.id);
    check("a notification for his phone is written", bobNotices.length === 1 && bobNotices[0].kind === "connect_wrote" && bobNotices[0].eventKey === bobMessages[0]?.key);
    check("it is still true just before it goes", await W.waitNoticeStillSo(bobNotices[0].eventKey, bob.id, at(11 * MINUTE)));
    check("a touch on it leads to her page", (await W.hostHandleOfWait(bobNotices[0].aboutId!)) === maya.handle);
    row = await waitRow(bob.id, maya.id);
    check("he now knows of every open time in his hour", row.knownStarts.length === wednesdays.length && row.toldAt?.getTime() === base + 10 * MINUTE);
    check("the round after says nothing new", (await round(at(15 * MINUTE))) === 0 && (await messagesTo(bob.id)).length === 1);

    // ----------------------------------------------------------------------
    console.log("\n2. Two hours open together: one message. And 24 hours between two messages");
    const dan = await person("dan");
    await save(dan, maya, [WED_2, THU_4, FRI_10], at(20 * MINUTE));
    check("what is open when he saves counts as known: he is not told about it", (await waitRow(dan.id, maya.id)).knownStarts.length === wednesdays.length && (await round(at(25 * MINUTE))) === 0);
    await openHour(maya.id, 4, 16);
    await openHour(maya.id, 5, 10);
    check("Thursday and Friday open together: he is told once", (await round(at(30 * MINUTE))) === 1 && (await messagesTo(dan.id)).length === 1);
    const danText = (await messagesTo(dan.id))[0]?.body ?? "";
    check("the message names three times, then how many more", danText.split("\n").filter((line) => /^(Thu|Fri), /.test(line)).length === 3 && /\nand \d+ more$/.test(danText), danText);
    check("the look before sending asks about the three times that are written out", (await waitRow(dan.id, maya.id)).toldStarts.length === 3);
    check("Bob did not mark those hours and hears nothing", (await messagesTo(bob.id)).length === 1);
    // Bob adds Saturday morning to his hours an hour after his message; Maya opens it.
    await save(bob, maya, [WED_2, SAT_9], at(HOUR));
    await openHour(maya.id, 6, 9);
    check("inside 24 hours of his last message he is not told again", (await round(at(2 * HOUR))) === 0 && (await messagesTo(bob.id)).length === 1);
    row = await waitRow(bob.id, maya.id);
    check("the new time stays news: it is not among what he knows", !row.knownStarts.some((start) => markAt(start, LA) === SAT_9));
    check("24 hours after his last message he is told", (await round(at(24 * HOUR + 11 * MINUTE))) >= 1 && (await messagesTo(bob.id)).length === 2);

    // ----------------------------------------------------------------------
    console.log("\n3. A booked call is cancelled");
    const eve = await person("eve");
    const gus = await person("gus");
    const now3 = at(2 * HOUR + 5 * MINUTE);
    const firstWednesday = wednesdays[0];
    const { booking: evesAsk } = await ask(eve, maya.id, firstWednesday, now3);
    const { callId } = await B.accept({ bookingId: evesAsk.id, hostId: maya.id, now: now3 });
    await save(gus, maya, [WED_2], now3);
    const gusBefore = await waitRow(gus.id, maya.id);
    check("Gus marks Wednesday 2 PM while Eve's call is booked there: that time is not among what he knows", !gusBefore.knownStarts.includes(firstWednesday.getTime()) && gusBefore.knownStarts.length > 0);
    check("nothing to tell him", (await round(new Date(now3.getTime() + 5 * MINUTE))) === 0 && (await messagesTo(gus.id)).length === 0);
    const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
    await cancelCall({ call, payment: null, by: "customer", now: new Date(now3.getTime() + 6 * MINUTE) });
    check("Eve cancels: the next round tells Gus", (await round(new Date(now3.getTime() + 10 * MINUTE))) >= 1 && (await messagesTo(gus.id)).length === 1);
    const gusMessage = (await messagesTo(gus.id))[0];
    const wednesdayWords = new Intl.DateTimeFormat("en-US", { timeZone: LA, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(firstWednesday);
    check("the message names the time that opened, and never who cancelled", Boolean(gusMessage?.body.includes(wednesdayWords)) && !gusMessage.body.includes(eve.name), gusMessage?.body);

    // ----------------------------------------------------------------------
    console.log("\n4. It ends when he books; nothing while his request waits");
    const fay = await person("fay");
    const now4 = at(3 * HOUR);
    await save(fay, maya, [SUN_9], now4);
    const thursday = (await B.openTimes((await B.offerOf(maya.id))!, 30, now4)).find((start) => markAt(start.getTime(), LA) === THU_4)!;
    const { booking: faysAsk } = await ask(fay, maya.id, thursday, now4);
    await openHour(maya.id, 7, 9);
    check("her Sunday hour opens while Fay's request waits for her answer: Fay is not told", (await round(new Date(now4.getTime() + 5 * MINUTE))) === 0 && (await messagesTo(fay.id)).length === 0);
    check("and nothing about her wait changed", (await waitRow(fay.id, maya.id)).knownStarts.length === 0);
    await B.accept({ bookingId: faysAsk.id, hostId: maya.id, now: new Date(now4.getTime() + 6 * MINUTE) });
    check("Maya accepts: Fay has a call with her, and her wait is gone", (await waitRow(fay.id, maya.id)) === undefined);
    check("Gus, who has no call with her, still waits", Boolean(await waitRow(gus.id, maya.id)));

    // ----------------------------------------------------------------------
    console.log("\n5. Who is not told: a block either way, a paused account");
    const hal = await person("hal");
    const ivy = await person("ivy");
    const now5 = at(4 * HOUR);
    await closeHour(maya.id, 7, 9);
    await save(hal, maya, [SUN_9], now5);
    await save(ivy, maya, [SUN_9], now5);
    await db.insert(schema.blocks).values({ blockerId: maya.id, blockedId: hal.id });
    await db.update(schema.user).set({ pausedAt: now5 }).where(eq(schema.user.id, ivy.id));
    await openHour(maya.id, 7, 9);
    check("Maya has blocked Hal, and Ivy's account is paused: neither is told", (await round(new Date(now5.getTime() + 5 * MINUTE))) === 0 && (await messagesTo(hal.id)).length === 0 && (await messagesTo(ivy.id)).length === 0);
    check("a blocked person cannot ask at all, and is told nothing of the block", (await refusal(save(hal, maya, [SUN_9], now5))) === WAIT_REFUSALS.notNow);
    process.env.TIME_OPENS_EMAILS_ADDRESS = "1 Check Street, Checktown, CA 90000";
    await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, maya.id), eq(schema.blocks.blockedId, hal.id)));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, ivy.id));
    check("once the block and the pause are gone, both are told", (await round(new Date(now5.getTime() + 10 * MINUTE))) === 2);
    await db.update(schema.user).set({ pausedAt: now5 }).where(eq(schema.user.id, maya.id));
    check("Maya's own account is paused: nobody is told, and what they knew of is forgotten", (await round(new Date(now5.getTime() + 11 * MINUTE))) === 0 && (await waitRow(ivy.id, maya.id)).knownStarts.length === 0);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, maya.id));

    // ----------------------------------------------------------------------
    console.log("\n6. The email is looked at again before it is sent");
    const [halEmail] = await emailsTo(hal.email);
    const later = new Date(now5.getTime() + 15 * MINUTE);
    const [halMessage] = await messagesTo(hal.id);
    check("with a postal address set, the email is written, with the message's key", Boolean(halEmail) && halEmail.dedupeKey === halMessage?.key);
    check('the email ends with "Stop telling me about Maya" and a link that needs no sign-in', Boolean(halEmail?.body.includes(`Stop telling me about ${maya.displayName}:`) && halEmail.body.includes("/unsubscribe?token=") && halEmail.body.includes(`what=wait&host=${maya.handle}`)));
    check('the email\'s link reads "See Maya\'s calendar"', Boolean(halEmail?.body.includes(`See ${maya.displayName}'s calendar:\n`) && halEmail.body.includes(`/h/${maya.handle}\n`)));
    check("written with a postal address set, it carries the address", Boolean(halEmail?.body.includes("1 Check Street, Checktown, CA 90000")));
    check("and may be sent while the time is open", (await W.waitEmailProblem(halEmail, later)) === null, await W.waitEmailProblem(halEmail, later));
    check("an email that does not carry the address is not sent", (await W.waitEmailProblem({ ...halEmail, body: "Written before there was an address." }, later)) === NO_ADDRESS_YET);
    check("an email of another kind is none of this look's business", (await W.waitEmailProblem({ dedupeKey: "accepted:x:customer", to: hal.email, body: "" }, later)) === undefined);
    await db.update(schema.user).set({ email: `timewaits-${RUN}-hal-new@example.test` }).where(eq(schema.user.id, hal.id));
    check("not to an address he has changed since", (await W.waitEmailProblem(halEmail, later)) === "their address has changed");
    await db.update(schema.user).set({ email: hal.email }).where(eq(schema.user.id, hal.id));
    await closeHour(maya.id, 7, 9);
    check("Maya closes the hour again: the email is dropped", (await W.waitEmailProblem(halEmail, later)) === "the times it names are no longer open");
    const [halNotice] = await db.select().from(schema.messages).where(and(eq(schema.messages.userId, hal.id), like(schema.messages.key, "time-wait:%")));
    check("so is the phone notification", !(await W.waitNoticeStillSo(halNotice.key, hal.id, later)));
    check("the message inside the app stays", (await messagesTo(hal.id)).length === 1);

    // ----------------------------------------------------------------------
    console.log("\n7. Stopping");
    const token = await unsubscribeTokenFor(bob.id);
    check("an unknown link stops nothing", !(await W.stopWaitWithToken("x".repeat(32), maya.handle)) && Boolean(await waitRow(bob.id, maya.id)));
    check("the page behind the link shows her name to Bob, who waits for her", (await W.hostNameForStop(token, maya.handle)) === maya.displayName);
    check("and to nobody else: not without his secret, and not for a host he does not wait for", (await W.hostNameForStop("x".repeat(32), maya.handle)) === null && (await W.hostNameForStop("", maya.handle)) === null && (await W.hostNameForStop(token, "nobody-such")) === null);
    check("the link in Bob's email stops it, without signing in", (await W.stopWaitWithToken(token, maya.handle)) && (await waitRow(bob.id, maya.id)) === undefined);
    check("after that the page shows her name no more", (await W.hostNameForStop(token, maya.handle)) === null);
    check("Dan's list names Maya", (await W.waitsOf(dan.id)).map((wait) => wait.hostId).join() === maya.id);
    const dansWait = (await waitRow(dan.id, maya.id)).id;
    check("Dan changes his hours: the same wait, with the new hours", (await save(dan, maya, [WED_2], at(4 * HOUR + 30 * MINUTE), dansWait)) && (await waitRow(dan.id, maya.id)).id === dansWait && (await waitRow(dan.id, maya.id)).hours.join() === String(WED_2));
    await W.stopWait({ customerId: dan.id, hostId: maya.id });
    check('"Stop" on his list ends it', (await waitRow(dan.id, maya.id)) === undefined && (await W.waitsOf(dan.id)).length === 0);
    check("a change still open in another tab does not bring it back", !(await save(dan, maya, [WED_2, THU_4], at(4 * HOUR + 40 * MINUTE), dansWait)) && (await waitRow(dan.id, maya.id)) === undefined);

    // ----------------------------------------------------------------------
    console.log("\n8. At most 20 hosts, and the founder's switch");
    const kim = await person("kim");
    const others: string[] = [];
    for (let n = 0; n < WAIT_HOURS.perPerson; n++) others.push((await person(`other${n}`)).id);
    await db.insert(waits).values(others.map((hostId) => ({ customerId: kim.id, hostId, hours: [WED_2], timeZone: LA, lengthMinutes: 30, lookedUntil: at(0) })));
    check("a twenty-first host is refused", (await refusal(save(kim, maya, [WED_2], at(5 * HOUR)))) === say(WAIT_REFUSALS.tooMany, { limit: WAIT_HOURS.perPerson }, "en"));
    check("nobody can ask about themselves", (await refusal(save(maya, maya, [WED_2], at(5 * HOUR)))) === WAIT_REFUSALS.notNow);
    await setSwitches({ timeWaitsOff: true });
    try {
      const jon = await person("jon");
      check("switched off: nobody can ask", (await refusal(save(jon, maya, [WED_2], at(5 * HOUR)))) === WAIT_REFUSALS.notNow);
      await openHour(maya.id, 7, 9);
      check("switched off: the round tells nobody", (await round(at(30 * HOUR))) === 0);
      await closeHour(maya.id, 7, 9);
    } finally {
      await setSwitches({ timeWaitsOff: false });
    }
    check("switched on again, nobody's hours were lost", Boolean(await waitRow(gus.id, maya.id)));

    // ----------------------------------------------------------------------
    console.log("\n9. The far end of her calendar");
    const nia = await host("nia");
    await openHour(nia.id, 3, 14);
    const lee = await person("lee");
    await save(lee, nia, [WED_2], at(0));
    const leeBefore = await waitRow(lee.id, nia.id);
    check("Lee marks an hour in which Nia is free every week: he knows of those times", leeBefore.knownStarts.length > 0);
    check("a week later a new Wednesday has come into view, and he is not told: he has a time to take", (await round(at(7 * DAY), { hostIds: [nia.id] })) === 0 && (await messagesTo(lee.id)).length === 0);
    const leeAfter = await waitRow(lee.id, nia.id);
    check("the new Wednesday joined what he knows, and the old one that passed left it", leeAfter.knownStarts.some((start) => !leeBefore.knownStarts.includes(start)) && leeBefore.knownStarts.some((start) => !leeAfter.knownStarts.includes(start)) && leeAfter.lookedUntil.getTime() > leeBefore.lookedUntil.getTime());
    // Oda shows one week only, and is open on Mondays at 2 PM. On Monday afternoon nothing of that is left in view.
    const oda = await host("oda", 1);
    await openHour(oda.id, 1, 14);
    const moe = await person("moe");
    await save(moe, oda, [markOf(1, 14)], at(6 * HOUR));
    check("Moe marks Monday 2 PM after this Monday's times have passed: he knows of none", (await waitRow(moe.id, oda.id)).knownStarts.length === 0);
    check("the next day the coming Monday is in view, nothing else is open for him, and he is told", (await round(at(DAY), { hostIds: [oda.id] })) === 1 && (await messagesTo(moe.id)).length === 1);

    // ----------------------------------------------------------------------
    console.log("\n10. A host takes all her hours away, and puts them back");
    const pia = await host("pia");
    await openHour(pia.id, 3, 14);
    const quin = await person("quin");
    await save(quin, pia, [WED_2], at(0));
    check("Quin knows of Pia's Wednesday times", (await waitRow(quin.id, pia.id)).knownStarts.length > 0);
    await closeHour(pia.id, 3, 14);
    check("Pia removes her only hours: nothing to tell, and what he knew of is forgotten", (await round(at(10 * MINUTE), { hostIds: [pia.id] })) === 0 && (await waitRow(quin.id, pia.id)).knownStarts.length === 0);
    await openHour(pia.id, 3, 14);
    check("she puts them back: he is told", (await round(at(20 * MINUTE), { hostIds: [pia.id] })) === 1 && (await messagesTo(quin.id)).length === 1);

    // ----------------------------------------------------------------------
    console.log("\n11. What the host sees: numbers only (part 2)");
    const rae = await host("rae");
    await openHour(rae.id, 3, 14);
    const sam = await person("sam");
    const tia = await person("tia");
    const uma = await person("uma");
    await save(sam, rae, [WED_2, THU_4], at(0));
    await save(uma, rae, [WED_2], at(0));
    // Tia looks from New York: her Wednesday 5 PM is Rae's Wednesday 2 PM.
    await db.insert(waits).values({ customerId: tia.id, hostId: rae.id, hours: [markOf(3, 17)], timeZone: "America/New_York", lengthMinutes: 30, lookedUntil: at(0) });
    const numbers = () => N.waitNumbersOf(rae.id, LA, at(0));
    check("Rae sees how many people wait", (await N.waitingCountOf(rae.id)) === 3);
    check("and for which hours, on her own clock", JSON.stringify(await numbers()) === JSON.stringify({ [WED_2]: 3, [THU_4]: 1 }));
    // plans/162: which of those numbers stand out. The hour three people want is inside her open hours already (Wednesday
    // 2 to 3 PM), so it is not one to open; Thursday 4 PM, with one person, is the most she can still reach.
    const { bookableDays, earliestStart, waitSpots } = await import("../src/lib/home/wait-spots");
    const { weekdayOfDay } = await import("../src/lib/home/hours-draft");
    const { todayIn } = await import("../src/lib/booking/slots");
    const raeHours = await db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, rae.id));
    const lookDays = bookableDays(todayIn(LA, at(0)), 2);
    const soonest = earliestStart(at(0), 10, LA);
    // Every Thursday she can still be booked on, at 4 PM, and nothing else.
    const thursdays = lookDays.filter((day) => weekdayOfDay(day) === 4 && (day > soonest.day || (day === soonest.day && soonest.minute <= 16 * 60))).map((day) => `${day}:16`);
    const spots = waitSpots({ waiting: await numbers(), days: lookDays, earliest: soonest, blocksOn: (day) => raeHours.filter((one) => one.weekday === weekdayOfDay(day)), taken: [], off: [] });
    check("of those, the number that stands out is on an hour she can still open: Thursday 4 PM, not the Wednesday hour she offers already", raeHours.length === 1 && thursdays.length > 0 && JSON.stringify([...spots.filled].sort()) === JSON.stringify([...thursdays].sort()) && spots.first !== null && `${spots.first.day}:${spots.first.hour}` === thursdays[0], JSON.stringify([...spots.filled]));
    await db.insert(schema.blocks).values({ blockerId: rae.id, blockedId: uma.id });
    check("someone she blocks is still counted, so the numbers do not tell her whose hours were whose", (await N.waitingCountOf(rae.id)) === 3 && (await numbers())[WED_2] === 3);
    check("a host nobody waits for sees no number", (await N.waitingCountOf(sam.id)) === 0 && Object.keys(await N.waitNumbersOf(sam.id, LA, at(0))).length === 0);
    await setSwitches({ timeWaitsOff: true });
    try {
      check("switched off: no numbers", (await N.waitingCountOf(rae.id)) === 0 && Object.keys(await numbers()).length === 0);
    } finally {
      await setSwitches({ timeWaitsOff: false });
    }
    await closeAccount({ userId: sam.id, by: sam.id });
    check("Sam closes his account: he is counted no more", (await N.waitingCountOf(rae.id)) === 2 && JSON.stringify(await numbers()) === JSON.stringify({ [WED_2]: 2 }));

    // ----------------------------------------------------------------------
    console.log("\n12. The phone apps (part 3)");
    const { hostPageFor } = await import("../src/lib/app-door/host-page");
    const { calendarFor } = await import("../src/lib/app-door/calendar");
    const { appMessagesOf } = await import("../src/lib/messages/messages");
    const { wayFor } = await import("../src/lib/app-door/connect-message-rules");
    const appSwitches = { memberships: "off" as const, tips: false, availableNow: true, messages: true, accountDeletion: true };
    const vera = await host("vera");
    await openHour(vera.id, 3, 14);
    const wes = await person("wes");
    const xia = await person("xia");
    const screenFor = (viewer: { id: string } | null) => hostPageFor(viewer ? { id: viewer.id } : null, vera.handle, {}, appSwitches, { counted: false, signedInId: viewer?.id ?? null });
    const first = await screenFor(wes);
    check("her screen offers it to someone signed in, with nothing marked yet", first?.wait?.length === 30 && first.wait.mine === null);
    const looking = await screenFor(null);
    check("and to someone only looking", Boolean(looking?.wait) && looking?.wait?.mine === null);
    check("not on her own screen", (await screenFor(vera))?.wait === null);
    await save(wes, vera, [THU_4], at(0));
    const mine = (await screenFor(wes))?.wait?.mine;
    check("what he marked comes back with her screen", mine?.marks.join() === String(THU_4) && mine?.timeZone === LA && mine?.id === (await waitRow(wes.id, vera.id)).id);
    await db.insert(schema.blocks).values({ blockerId: xia.id, blockedId: vera.id });
    check("someone who blocked her is offered nothing", !(await screenFor(xia))?.wait);
    // (His list on the app's Following screen and the line on her home screen are read by files a script cannot load:
    // they are looked at in the app itself. What they are made from, `waitsOf` and `waitingCountOf`, is checked above.)
    const herHours = await calendarFor({ id: vera.id, timeZone: LA, paused: false }, "off", at(0));
    check("her hours screen gets the numbers", JSON.stringify(herHours.grid.waiting) === JSON.stringify({ [THU_4]: 1 }));
    await openHour(vera.id, 4, 16);
    check("she opens the hour he marked: he is told", (await round(at(10 * MINUTE), { hostIds: [vera.id] })) === 1);
    const shown = await appMessagesOf(wes.id);
    check("the message is among those the apps show, and its button leads to her screen", shown.length === 1 && JSON.stringify(wayFor(shown[0].path, shown[0].key)) === JSON.stringify({ kind: "host", handle: vera.handle }));
    // The same message, had it named a time only a member can book: its key ends in ":m".
    if (shown[0]) await db.update(schema.messages).set({ key: `${shown[0].key}:m` }).where(eq(schema.messages.id, shown[0].id));
    check("one that names a time for members only is not shown in the apps", (await appMessagesOf(wes.id)).length === 0 && (await messagesTo(wes.id)).length === 1);
    await setSwitches({ timeWaitsOff: true });
    try {
      check("switched off: her screen offers nothing", (await screenFor(wes))?.wait === null);
    } finally {
      await setSwitches({ timeWaitsOff: false });
    }

    // ----------------------------------------------------------------------
    console.log("\n13. A closed account");
    await closeAccount({ userId: gus.id, by: gus.id });
    check("Gus closes his account: his wait is gone", (await waitRow(gus.id, maya.id)) === undefined);
    await closeAccount({ userId: nia.id, by: nia.id });
    check("Nia closes hers: Lee no longer waits for her", (await waitRow(lee.id, nia.id)) === undefined && (await W.waitsOf(lee.id)).length === 0);
    check("and nobody can ask about a closed host", (await refusal(save(lee, nia, [WED_2], at(8 * DAY)))) === WAIT_REFUSALS.notNow && (await waitRow(lee.id, nia.id)) === undefined);
  } finally {
    // What this run made is removed, so the next run starts clean. (People are left as test data, like the other booking scripts do.)
    if (made.length) {
      await db.delete(waits).where(or(inArray(waits.customerId, made), inArray(waits.hostId, made)));
      const ids = (await db.select({ id: schema.bookings.id }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, made), inArray(schema.bookings.hostId, made)))).map((b) => b.id);
      if (ids.length) {
        await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, ids));
        await db.delete(schema.bookings).where(inArray(schema.bookings.id, ids));
      }
      await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `timewaits-${RUN}-%`));
      await db.delete(schema.phoneNotices).where(inArray(schema.phoneNotices.userId, made));
      await db.delete(schema.appPhones).where(inArray(schema.appPhones.userId, made));
      await db.delete(schema.messages).where(inArray(schema.messages.userId, made));
      await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, made), inArray(schema.blocks.blockedId, made)));
      await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, made));
      await db.update(schema.hostProfiles).set({ status: "suspended", hidden: true }).where(inArray(schema.hostProfiles.userId, made));
    }
    await setSwitches({ timeWaitsOff: switchWas });
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
