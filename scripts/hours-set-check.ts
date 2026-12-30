/**
 * Testing tool: a whole set of changes to a host's hours, saved in one step, and a date with its
 * own hours (plans/94-available-hours-calendar.md), through the library's own functions.
 *
 * What is real and what is pretended:
 *   real       saveHours and everything it calls, against the database; what a customer is then
 *              offered, read back through offerOf and openTimes; "Hosts to explore".
 *   pretended  the people, the founder's approval and an open invitation: written straight into
 *              the database, the invitation as invite() writes it.
 *
 * It needs no running app and nothing at Stripe. It makes its own people (email
 * "hoursset-<run>-<name>@example.test") and removes them and what they made at the end; it deletes
 * nothing else. It only runs against a database made for checking (its name must end in "_check").
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/hours-set-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { eq, inArray, like, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().slice(0, 8);
const NY = "America/New_York";

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const { saveHours, hasHours, mayKeepMemberHours, CalendarError } = await import("../src/lib/booking/calendar");
  const { CALENDAR_WORDS } = await import("../src/lib/booking/calendar-words");
  const { offerOf, openTimes } = await import("../src/lib/booking/bookings");
  const { ownDaysOf } = await import("../src/lib/booking/own-days");
  const { todayIn } = await import("../src/lib/booking/slots");
  const { hostsWhoFit } = await import("../src/lib/profiles/search");

  const now = new Date();
  const made: string[] = [];
  async function newPerson(name: string): Promise<string> {
    const id = `hoursset-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `Hours ${name} ${RUN}`, email: `hoursset-${RUN}-${name}@example.test`, emailVerified: true, timeZone: NY, adultConfirmedAt: now, termsAcceptedAt: now });
    made.push(id);
    return id;
  }
  const today = todayIn(NY, now);
  const dayIn = (days: number) => Temporal.PlainDate.from(today).add({ days }).toString();
  const weeklyOf = async (id: string) => db.select().from(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, id)).orderBy(schema.weeklyHours.weekday, schema.weeklyHours.startMinute);
  const week = async (id: string) => (await weeklyOf(id)).map((h) => `${h.weekday}:${h.startMinute}-${h.endMinute}${h.membersOnly ? "m" : ""}`).join(" ");
  const dates = async (id: string) => (await ownDaysOf(db, id)).map((d) => `${d.day}[${d.hours.map((b) => `${b.startMinute}-${b.endMinute}${b.membersOnly ? "m" : ""}`).join(",")}]`).join(" ");
  const empty = { remove: [] as string[], add: [] as Array<{ weekday: number; startMinute: number; endMinute: number; membersOnly: boolean }>, dates: [] as Array<{ day: string; hours: Array<{ startMinute: number; endMinute: number; membersOnly: boolean }> | null }> };
  /** What a save answered: "saved", "ask", or the sentence it was refused with. */
  const tried = async (run: Promise<{ saved: true } | { ask: unknown } | { askDates: unknown }>) =>
    run.then(
      (answer) => ("ask" in answer ? "ask" : "askDates" in answer ? "askDates" : "saved"),
      (error: unknown) => (error instanceof CalendarError ? `refused: ${error.message}` : `ERROR: ${error instanceof Error ? error.message : String(error)}`),
    );
  /** The open times on one of her dates, as clock times in New York. */
  const openOn = async (hostId: string, day: string) => {
    const offer = await offerOf(hostId);
    if (!offer) return null;
    const starts = await openTimes(offer, 30, now);
    return starts.filter((start) => todayIn(NY, start) === day).map((start) => new Intl.DateTimeFormat("en-GB", { timeZone: NY, hour: "2-digit", minute: "2-digit" }).format(start));
  };

  try {
    const anna = await newPerson("anna"); // the host
    const ben = await newPerson("ben"); // is invited by Anna
    await db.insert(schema.hostCalendars).values({ userId: anna, timeZone: NY });
    await db.insert(schema.hostProfiles).values({ userId: anna, handle: `hs${RUN}anna`, handleKey: `hs${RUN}anna`, displayName: `Anna Hours ${RUN}`, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });

    // ----------------------------------------------------------------------
    console.log("\n1. The usual week, saved as a set");
    check("a host with no hours has none, cannot be booked, and is not among the hosts to explore", !(await hasHours(anna, now)) && (await offerOf(anna)) === null && !(await hostsWhoFit(null)).includes(anna));
    check("Monday 9 to 12 is added", (await tried(saveHours(anna, { ...empty, add: [{ weekday: 1, startMinute: 540, endMinute: 720, membersOnly: false }] }))) === "saved" && (await week(anna)) === "1:540-720");
    check("now she has hours, can be booked, and is among the hosts to explore", (await hasHours(anna, now)) && (await offerOf(anna)) !== null && (await hostsWhoFit(null)).includes(anna));
    const [monday] = await weeklyOf(anna);
    check("moving Monday's hours to Tuesday is one set: the old stretch out, the new one in", (await tried(saveHours(anna, { ...empty, remove: [monday.id], add: [{ weekday: 2, startMinute: 540, endMinute: 720, membersOnly: false }] }))) === "saved" && (await week(anna)) === "2:540-720");
    check("a stretch that is no longer hers refuses the whole set: what came with it is not added", (await tried(saveHours(anna, { ...empty, remove: [randomUUID()], add: [{ weekday: 3, startMinute: 540, endMinute: 720, membersOnly: false }] }))).startsWith("refused: Those hours were changed in the meantime") && (await week(anna)) === "2:540-720");
    check("hours over hours she already has are refused", (await tried(saveHours(anna, { ...empty, add: [{ weekday: 2, startMinute: 600, endMinute: 660, membersOnly: false }] }))).startsWith("refused: Those hours overlap") && (await week(anna)) === "2:540-720");
    check("a stretch can take the place of one that goes in the same set", (await tried(saveHours(anna, { ...empty, remove: [(await weeklyOf(anna))[0].id], add: [{ weekday: 2, startMinute: 600, endMinute: 780, membersOnly: false }] }))) === "saved" && (await week(anna)) === "2:600-780");
    check('"Members only" is refused for a host who cannot have members, on a weekly stretch and on a date alike; nothing is saved', !(await mayKeepMemberHours(anna)) && (await tried(saveHours(anna, { ...empty, add: [{ weekday: 4, startMinute: 540, endMinute: 600, membersOnly: true }] }))) === `refused: ${CALENDAR_WORDS.membersNotYetKeep}` && (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(3), hours: [{ startMinute: 540, endMinute: 600, membersOnly: true }] }] }))) === `refused: ${CALENDAR_WORDS.membersNotYetKeep}` && (await week(anna)) === "2:600-780" && (await dates(anna)) === "");
    check("a set that is not a set is refused", (await tried(saveHours(anna, { ...empty, add: [{ weekday: 2, startMinute: 1.5, endMinute: 2000, membersOnly: false }] }))) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await tried(saveHours(anna, { remove: "x" } as never))) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await tried(saveHours(anna, { ...empty, dates: [{ day: "2026-02-30", hours: [] }] }))) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(3), hours: [] }, { day: dayIn(3), hours: null }] }))) === `refused: ${CALENDAR_WORDS.hoursGone}`);

    // ----------------------------------------------------------------------
    console.log("\n2. A date with its own hours");
    // Her usual week is now every day 10 to 13, so that every date below has usual hours to stand in place of.
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, anna));
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: anna, weekday, startMinute: 600, endMinute: 780 })));
    const usual = await openOn(anna, dayIn(3));
    check("a usual day offers its usual times", usual !== null && usual[0] === "10:00" && usual.every((time) => time >= "10:00" && time < "13:00"), (usual ?? []).join(" "));
    check("one date gets its own hours (2 PM to 4 PM) and another is closed, in one set", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(3), hours: [{ startMinute: 840, endMinute: 960, membersOnly: false }] }, { day: dayIn(4), hours: [] }] }))) === "saved" && (await dates(anna)) === `${dayIn(3)}[840-960] ${dayIn(4)}[]`);
    const own = await openOn(anna, dayIn(3));
    check("on that date a customer is offered the date's own times and none of the usual ones", own !== null && own.length > 0 && own[0] === "14:00" && own.every((time) => time >= "14:00" && time < "16:00"), (own ?? []).join(" "));
    check("on the closed date nothing is offered, and the day after is as usual", (await openOn(anna, dayIn(4)))?.length === 0 && (await openOn(anna, dayIn(5)))?.[0] === "10:00");
    check("a date's list is saved in order, whatever order it came in", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(6), hours: [{ startMinute: 900, endMinute: 960, membersOnly: false }, { startMinute: 480, endMinute: 540, membersOnly: false }] }] }))) === "saved" && (await dates(anna)).endsWith(`${dayIn(6)}[480-540,900-960]`));
    check("two blocks over each other on a date are refused", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(7), hours: [{ startMinute: 480, endMinute: 600, membersOnly: false }, { startMinute: 540, endMinute: 660, membersOnly: false }] }] }))).startsWith("refused: Two of the hours on"));
    check("a block that ends before it starts is refused", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(7), hours: [{ startMinute: 600, endMinute: 600, membersOnly: false }] }] }))).startsWith("refused: The end must be later"));
    check("more than six blocks on a date are refused", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(7), hours: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ startMinute: i * 120, endMinute: i * 120 + 60, membersOnly: false })) }] }))).startsWith("refused: That is a lot of separate hours"));
    const before = `${await week(anna)} | ${await dates(anna)}`;
    check("a date that has passed is refused, and nothing of the set it came in is saved: all or nothing", (await tried(saveHours(anna, { ...empty, add: [{ weekday: 1, startMinute: 60, endMinute: 120, membersOnly: false }], dates: [{ day: dayIn(8), hours: [] }, { day: dayIn(-1), hours: [] }] }))) === `refused: ${CALENDAR_WORDS.dayPast}` && `${await week(anna)} | ${await dates(anna)}` === before);
    const yearOn = Temporal.PlainDate.from(today).add({ years: 1 });
    check("a date can be given its own hours up to a year ahead by the calendar, and not a day more", (await tried(saveHours(anna, { ...empty, dates: [{ day: yearOn.add({ days: 1 }).toString(), hours: [] }] }))) === `refused: ${CALENDAR_WORDS.dayTooFar}` && (await tried(saveHours(anna, { ...empty, dates: [{ day: yearOn.toString(), hours: [] }] }))) === "saved");
    check("a date is put back to her usual week", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(3), hours: null }, { day: yearOn.toString(), hours: null }] }))) === "saved" && !(await dates(anna)).includes(dayIn(3)) && (await openOn(anna, dayIn(3)))?.[0] === "10:00");
    check('a date not written exactly "2026-12-21", and a "members only" that is not a yes or a no, are refused', (await tried(saveHours(anna, { ...empty, dates: [{ day: `${dayIn(9)}[u-ca=gregory]`, hours: [] }] }))) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(9), hours: [{ startMinute: 60, endMinute: 120, membersOnly: "true" as never }] }] }))) === `refused: ${CALENDAR_WORDS.hoursGone}` && (await tried(saveHours(anna, { ...empty, add: [{ weekday: 1, startMinute: 60, endMinute: 120, membersOnly: "true" as never }] }))) === `refused: ${CALENDAR_WORDS.hoursGone}` && !(await dates(anna)).includes(dayIn(9)));

    // ----------------------------------------------------------------------
    console.log("\n3. A host with no usual week, only a date");
    await db.delete(schema.weeklyHours).where(eq(schema.weeklyHours.hostId, anna));
    await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, anna));
    check("a closed date alone is no hours: she cannot be booked", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(2), hours: [] }] }))) === "saved" && !(await hasHours(anna, now)) && (await offerOf(anna)) === null && !(await hostsWhoFit(null)).includes(anna));
    check("one real block on a date from today on is hours: she can be booked on that date, and is among the hosts to explore", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(2), hours: [{ startMinute: 840, endMinute: 960, membersOnly: false }] }] }))) === "saved" && (await hasHours(anna, now)) && (await openOn(anna, dayIn(2)))?.[0] === "14:00" && (await hostsWhoFit(null)).includes(anna));
    // A date that has passed, written straight into the database (a save never writes one).
    await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, anna));
    await db.insert(schema.dayHours).values({ hostId: anna, day: dayIn(-2), hours: [{ startMinute: 840, endMinute: 960, membersOnly: false }] });
    check("a block on a date that has passed is no hours", !(await hasHours(anna, now)) && (await offerOf(anna)) === null && !(await hostsWhoFit(null)).includes(anna));
    await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, anna));

    // ----------------------------------------------------------------------
    console.log("\n4. A shorter week, and an invitation");
    // Her week: Monday 9 to 10 (4 hours in four weeks) and Tuesday 9 to 9:30 (2 hours). Ben is invited to 2 hours a month.
    await db.insert(schema.weeklyHours).values([{ hostId: anna, weekday: 1, startMinute: 540, endMinute: 600 }, { hostId: anna, weekday: 2, startMinute: 540, endMinute: 570 }]);
    const inviteId = randomUUID();
    const [invited] = await db.insert(schema.memberships).values({ hostId: anna, customerId: ben, status: "invited", inviteId, invitedAt: now, inviteExpiresAt: new Date(now.getTime() + 7 * 24 * 3_600_000), inviteOfferVersion: 1, inviteMinutes: 120 }).returning();
    await db.insert(schema.membershipInvitations).values({ hostId: anna, customerId: ben, membershipId: invited.id, inviteId, sentAt: now });
    const statusOf = async () => (await db.select({ status: schema.memberships.status }).from(schema.memberships).where(eq(schema.memberships.id, invited.id)))[0].status;
    const [mon, tue] = await weeklyOf(anna);
    check("a set that moves hours and changes a date never asks about members", (await tried(saveHours(anna, { ...empty, remove: [tue.id], add: [{ weekday: 3, startMinute: 540, endMinute: 570, membersOnly: false }], dates: [{ day: dayIn(3), hours: [] }] }))) === "saved" && (await statusOf()) === "invited");
    check("choices for members sent with a week that is no shorter are refused, and nothing is saved", (await tried(saveHours(anna, { ...empty, dates: [{ day: dayIn(4), hours: [] }] }, { mark: "x", members: [] }))).startsWith("refused: These hours were changed in the meantime") && !(await dates(anna)).includes(dayIn(4)));
    const [, wed] = await weeklyOf(anna);
    check("a shorter week that still has room for the invitation is saved without a question", (await tried(saveHours(anna, { ...empty, remove: [wed.id] }))) === "saved" && (await week(anna)) === "1:540-600" && (await statusOf()) === "invited");
    // Now the last stretch goes: nothing is left for Ben's invitation. A change of a date travels in the same set.
    const cutSet = { ...empty, remove: [mon.id], dates: [{ day: dayIn(5), hours: [{ startMinute: 840, endMinute: 960, membersOnly: false }] }] };
    const asked = await saveHours(anna, cutSet);
    check("a cut that would only take an invitation back is not saved: she is shown the step first", "ask" in asked && asked.ask.invitationsTakenBack.length === 1 && asked.ask.invitationsTakenBack[0] === invited.id && asked.ask.members.length === 0);
    check("nothing of that set was saved: the stretch, the date and the invitation are as they were", (await week(anna)) === "1:540-600" && !(await dates(anna)).includes(dayIn(5)) && (await statusOf()) === "invited");
    check("with the mark of something else, nothing is saved", (await tried(saveHours(anna, cutSet, { mark: "not-the-mark", members: [] }))).startsWith("refused: Something about your members changed") && (await week(anna)) === "1:540-600" && (await statusOf()) === "invited");
    const mark = "ask" in asked ? asked.ask.mark : "";
    check("with the mark she was shown, the whole set is saved and the invitation is taken back", (await tried(saveHours(anna, cutSet, { mark, members: [] }))) === "saved" && (await week(anna)) === "" && (await dates(anna)).includes(`${dayIn(5)}[840-960]`) && (await statusOf()) === "ended");

    // ----------------------------------------------------------------------
    console.log("\n5. A shorter week, and a member");
    // Her week is Monday 9 to 10 again (4 hours in four weeks). Cara is her member with 2 hours a month (written straight into the database).
    await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, anna));
    await db.insert(schema.weeklyHours).values({ hostId: anna, weekday: 1, startMinute: 540, endMinute: 600 });
    const cara = await newPerson("cara");
    const [member] = await db.insert(schema.memberships).values({ hostId: anna, customerId: cara, status: "active", ownMinutes: 120, since: now }).returning();
    const memberNow = async () => (await db.select({ status: schema.memberships.status, hostStoppedAt: schema.memberships.hostStoppedAt }).from(schema.memberships).where(eq(schema.memberships.id, member.id)))[0];
    const [only] = await weeklyOf(anna);
    // Monday shrinks to 15 minutes (1 hour in four weeks): Cara's 2 hours no longer fit. A date travels in the same set.
    const memberSet = { ...empty, remove: [only.id], add: [{ weekday: 1, startMinute: 540, endMinute: 555, membersOnly: false }], dates: [{ day: dayIn(6), hours: [] }] };
    const shown = await saveHours(anna, memberSet);
    check("a cut that leaves a member without room is not saved: she is shown the step, with that member", "ask" in shown && shown.ask.members.length === 1 && shown.ask.members[0].membershipId === member.id && shown.ask.needed === 120 && shown.ask.hoursAfter === 60);
    const memberMark = "ask" in shown ? shown.ask.mark : "";
    const untouched = async () => (await week(anna)) === "1:540-600" && (await dates(anna)) === "" && (await memberNow()).hostStoppedAt === null;
    check("a choice that is none of the three is refused, with the right mark too: nothing is saved", (await tried(saveHours(anna, memberSet, { mark: memberMark, members: [{ membershipId: member.id, choice: "anything" as never }] }))).startsWith("refused: Choose for each member") && (await tried(saveHours(anna, memberSet, { mark: memberMark, members: "x" as never }))).startsWith("refused: Choose for each member") && (await untouched()));
    check("keeping a member who no longer fits is refused: nothing is saved", (await tried(saveHours(anna, memberSet, { mark: memberMark, members: [{ membershipId: member.id, choice: "keep" }] }))).startsWith("refused: The members you keep need") && (await untouched()));
    check("with her choice to pause the member, the whole set is saved and the member's renewal is stopped", (await tried(saveHours(anna, memberSet, { mark: memberMark, members: [{ membershipId: member.id, choice: "pause" }] }))) === "saved" && (await week(anna)) === "1:540-555" && (await dates(anna)) === `${dayIn(6)}[]` && (await memberNow()).hostStoppedAt !== null);

    // ----------------------------------------------------------------------
    console.log("\n6. Dates taken off, and her members (plans/191, rule 2)");
    const { datesAnswer } = await import("../src/lib/booking/cut-answer");
    const Room = await import("../src/lib/membership/room");
    const { HOURS_REFUSALS } = await import("../src/lib/booking/hours-refusals");
    // Dora is open every Monday from 9 to 11: 8 hours in four weeks. Eli has 6 hours a month, Finn (the newer member) 2.
    const dora = await newPerson("dora");
    const eli = await newPerson("eli");
    const finn = await newPerson("finn");
    await db.insert(schema.hostCalendars).values({ userId: dora, timeZone: NY });
    await db.insert(schema.hostProfiles).values({ userId: dora, handle: `hs${RUN}dora`, handleKey: `hs${RUN}dora`, displayName: `Dora Hours ${RUN}`, pricePer15Cents: 1000, status: "approved", usConfirmedAt: now });
    await db.insert(schema.weeklyHours).values({ hostId: dora, weekday: 1, startMinute: 540, endMinute: 660 });
    const [elis] = await db.insert(schema.memberships).values({ hostId: dora, customerId: eli, status: "active", ownMinutes: 360, since: new Date(now.getTime() - 60 * 86_400_000) }).returning();
    const [finns] = await db.insert(schema.memberships).values({ hostId: dora, customerId: finn, status: "active", ownMinutes: 120, since: new Date(now.getTime() - 10 * 86_400_000) }).returning();
    // (Neither has a month written down here, so for both a next month would start now.)
    // The Mondays of the month that starts now (and of its last day, whichever it is): three of them, all well inside it, stay; she takes the others off. 6 hours are left.
    const mondays = Array.from({ length: 32 }, (_, i) => i).filter((i) => Temporal.PlainDate.from(today).add({ days: i }).dayOfWeek === 1);
    const stay = mondays.filter((i) => i >= 1 && i <= 27).slice(0, 3);
    const offSet = { ...empty, dates: mondays.filter((i) => !stay.includes(i)).map((i) => ({ day: dayIn(i), hours: [] })) };
    const knows = { knows: true };
    const first = await saveHours(dora, offSet, undefined, now, knows);
    check("dates taken off that would pause a member are not saved: she is shown the step first", "askDates" in first && (await dates(dora)) === "", JSON.stringify(first).slice(0, 200));
    const cut = "askDates" in first ? first.askDates : null;
    check("the step names Finn, the newer member, and what is missing: 2 hours", cut?.pauses.length === 1 && cut.pauses[0].membershipId === finns.id && cut.pauses[0].missing === 120, JSON.stringify(cut?.pauses));
    check('both members can be chosen: Eli starts on "keep", Finn on "pause"', JSON.stringify(cut?.members.map((member) => [member.membershipId, member.suggested])) === JSON.stringify([[elis.id, "keep"], [finns.id, "pause"]]), JSON.stringify(cut?.members));
    const words = cut ? await datesAnswer(dora, cut) : null;
    check("the screen is told the founder's two sentences, with the hours to add and the two dates", words?.change === "If you cut these hours, you would not have enough hours to keep all your members." && words.lines.length === 1 && /^Add 2 more hours between \w+ \d+ and \w+ \d+ to keep Hours finn \w+'s membership\.$/.test(words.lines[0]), words?.lines[0]);
    check('and "Back to calendar", the heading "Or choose members to pause", "Keep" and "Pause on <day>" for each member, and the field "Message"', words?.cancel === "Back to calendar" && words.heading === "Or choose members to pause" && words.kind === "dates" && words.members.every((member) => member.keep === "Keep" && /^Pause on \w+ \d+$/.test(member.pause) && member.less === null && member.wrote === undefined) && words.message?.label === "Message", JSON.stringify(words?.members[0]));
    const datesMark = cut?.mark ?? "";
    // (`note`: what she wrote to Eli. Each member she pauses has their own message; one written to a member she keeps is not stored.)
    const pick = (elisChoice: "keep" | "pause", finnsChoice: "keep" | "pause", note?: string) => ({ knows: true, choices: { mark: datesMark, members: [{ membershipId: elis.id, choice: elisChoice, ...(note === undefined ? {} : { note }) }, { membershipId: finns.id, choice: finnsChoice, note: "Written to a member she keeps." }] } });
    check("keeping both, who do not fit, is refused: nothing is saved", (await tried(saveHours(dora, offSet, undefined, now, pick("keep", "keep")))) === `refused: ${HOURS_REFUSALS.keptDatesNoFit}` && (await dates(dora)) === "");
    check("a choice for only one of them is refused", (await tried(saveHours(dora, offSet, undefined, now, { knows: true, choices: { mark: datesMark, members: [{ membershipId: finns.id, choice: "pause" }] } }))) === `refused: ${HOURS_REFUSALS.chooseKeepOrPause}` && (await dates(dora)) === "");
    check("choices made on another state of things are refused", (await tried(saveHours(dora, offSet, undefined, now, { knows: true, choices: { mark: "stale", members: [{ membershipId: elis.id, choice: "keep" }, { membershipId: finns.id, choice: "pause" }] } }))).startsWith("refused: ") && (await dates(dora)) === "");
    // She keeps Finn and chooses Eli, with a message.
    check("she keeps Finn and chooses Eli: the dates and her choice are saved together", (await tried(saveHours(dora, offSet, undefined, now, pick("pause", "keep", "  Back in   February.  ")))) === "saved" && (await dates(dora)) !== "");
    const marks = async (id: string) => (await db.select({ from: schema.memberships.giveWayFrom, note: schema.memberships.giveWayNote, status: schema.memberships.status }).from(schema.memberships).where(eq(schema.memberships.id, id)))[0];
    check("Eli is marked to give way first, with her message to him tidied; Finn is not, and what was written to him is not stored; both are still members", (await marks(elis.id)).from !== null && (await marks(elis.id)).note === "Back in February." && (await marks(finns.id)).from === null && (await marks(finns.id)).note === null && (await marks(elis.id)).status === "active" && (await marks(finns.id)).status === "active", JSON.stringify(await marks(elis.id)));
    check("nobody was sent anything", (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.to, `hoursset-${RUN}-%`))).filter((row) => row.to.includes("-eli@") || row.to.includes("-finn@")).length === 0);
    check("a renewal now follows her choice: Finn keeps his place, Eli would be paused", (await Room.keepsPlace(db, { id: finns.id, hostId: dora }, now)) && !(await Room.keepsPlace(db, { id: elis.id, hostId: dora }, now)));
    // The same Save again changes nothing for anybody: no step.
    check("saving the same dates again asks nothing: nobody new would be paused", (await tried(saveHours(dora, offSet, undefined, now, knows))) === "saved");
    // She adds the 2 missing hours on a Tuesday of that month: everyone fits again. (A Monday at the month's very end
    // goes back to her usual week with it: left off, it would make the month after short, and with her choice for
    // Eli used up by a renewal that goes through, she would rightly be asked about that month too.)
    const tuesday = dayIn(stay[0] + 1);
    const atTheEnd = mondays.filter((i) => i >= 28).map((i) => ({ day: dayIn(i), hours: null }));
    check("hours added on another date of the month are saved without a step", (await tried(saveHours(dora, { ...empty, dates: [{ day: tuesday, hours: [{ startMinute: 540, endMinute: 660, membersOnly: false }] }, ...atTheEnd] }, undefined, now, knows))) === "saved");
    check("and with them both keep their place at a renewal", (await Room.keepsPlace(db, { id: finns.id, hostId: dora }, now)) && (await Room.keepsPlace(db, { id: elis.id, hostId: dora }, now)));
    // Taking that Tuesday away again would pause Eli (her earlier choice stands): she is asked again, with Eli on "pause".
    const again = await saveHours(dora, { ...empty, dates: [{ day: tuesday, hours: null }] }, undefined, now, knows);
    check('taking those hours away again brings the step back, with her earlier choice: Eli on "pause", Finn on "keep"', "askDates" in again && JSON.stringify(again.askDates.members.map((member) => member.suggested)) === JSON.stringify(["pause", "keep"]), JSON.stringify(again).slice(0, 200));
    // What she wrote to Eli then stands in his field; Finn's is empty. Saved with Eli's field emptied, his message is gone.
    const againWords = "askDates" in again ? await datesAnswer(dora, again.askDates) : null;
    check("Eli's field starts on what she wrote to him before; Finn's has nothing", JSON.stringify(againWords?.members.map((member) => member.wrote ?? null)) === JSON.stringify(["Back in February.", null]), JSON.stringify(againWords?.members));
    const emptied = "askDates" in again ? await tried(saveHours(dora, { ...empty, dates: [{ day: tuesday, hours: null }] }, undefined, now, { knows: true, choices: { mark: again.askDates.mark, members: [{ membershipId: elis.id, choice: "pause", note: "   " }, { membershipId: finns.id, choice: "keep" }] } })) : "no step";
    check("saved with his field emptied, Eli is still chosen and his message is gone", emptied === "saved" && (await marks(elis.id)).from !== null && (await marks(elis.id)).note === null, `${emptied} ${JSON.stringify(await marks(elis.id))}`);
    await saveHours(dora, { ...empty, dates: [{ day: tuesday, hours: [{ startMinute: 540, endMinute: 660, membersOnly: false }] }] }, undefined, now, knows);
    check("a caller that does not know the step (an app installed before it) saves as before", (await tried(saveHours(dora, { ...empty, dates: [{ day: tuesday, hours: null }] }))) === "saved" && !(await dates(dora)).includes(tuesday));
    await db.update(schema.memberships).set({ giveWayFrom: null, giveWayNote: null }).where(eq(schema.memberships.hostId, dora));
    await db.delete(schema.dayHours).where(eq(schema.dayHours.hostId, dora));
    check("with her dates back, nothing would pause anybody", (await Room.lookAhead(db, dora, now)).walk.pauses.length === 0);
  } finally {
    // Only what this run made: its own people, and what hangs on them.
    // A clean-up that fails is a failure of the run: something this run made is still there.
    const quietly = (run: Promise<unknown>) =>
      run.catch((error: unknown) => {
        failures++;
        console.log(` FAIL  clean-up: ${error instanceof Error ? error.message : String(error)}`);
      });
    await quietly(db.delete(schema.membershipInvitations).where(inArray(schema.membershipInvitations.hostId, made)));
    await quietly(db.delete(schema.memberships).where(inArray(schema.memberships.hostId, made)));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `hoursset-${RUN}-%`)));
    await quietly(db.delete(schema.dayHours).where(inArray(schema.dayHours.hostId, made)));
    await quietly(db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, made)));
    await quietly(db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, made)));
    await quietly(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, made)));
    await quietly(db.delete(schema.user).where(inArray(schema.user.id, made)));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "The script stopped on something that is not an error.");
  process.exit(1);
});
