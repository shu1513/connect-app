/**
 * Testing tool: the app's side of the hidden member (plans/77-bad-connection-refund.md, part 1),
 * against a database made for checking and the app running on that same database. It plays the
 * hidden member's program at the app's two private addresses and checks:
 *
 *   - only the program's secret opens them; everyone else gets "not found";
 *   - with the switch "off" no call is named and no grade is kept;
 *   - on "record only" a call is named only while its room is open and one of its two people is
 *     in it, never when it was cancelled, stopped or closed, and without a pass in its last half minute;
 *   - the pass: hidden, a helper program, may not send anything, for that room only, for half a minute;
 *   - which lines are kept (a real call, one of its two people, the time the room was open) and
 *     that a line is saved once and as "host" or "customer";
 *   - a sign-up the program gave up is told to the founder once;
 *   - the attendance door does not keep the video service's messages about the hidden member;
 *   - the record worked out from the lines, and the removal after 60 days.
 *
 * It moves the hidden member's switch, which is one switch for the whole database, so it only
 * runs against a database made for checking (its name must end in "_check"), and puts the
 * switch back. It makes two people and their calls and removes them. It asks the video service
 * for nothing. Start the app with QUALITY_MEMBER_SECRET set, and run this with the same value.
 *
 * Usage: DATABASE_URL=…/something_check QUALITY_MEMBER_SECRET=… npx tsx scripts/quality-member-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like, sql } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const secret = process.env.QUALITY_MEMBER_SECRET ?? "";
  if (secret.length < 32) throw new Error("Set QUALITY_MEMBER_SECRET (32 characters or more) for the app and for this script, to the same value.");
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script moves the hidden member's switch, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);

  const { saveAttendance } = await import("../src/lib/attendance/save");
  const { QUALITY_MEMBER_IDENTITY, MEMBER_PASS_SECONDS, VIDEO_PROVIDER } = await import("../src/lib/video/livekit");
  const { qualityMemberSwitch, setQualityMember } = await import("../src/lib/quality-member/switch");
  const { loadServerRecord, removeOldMemberGrades } = await import("../src/lib/quality-member/save");
  const { KEEP_NOTES_DAYS } = await import("../src/lib/quality/notes");

  type Listed = { call: string; room: string; pass: string | null };
  const asMember = (path: string, init: RequestInit = {}, as: string | null = secret) =>
    fetch(`${BASE}${path}`, { ...init, headers: { ...(as === null ? {} : { authorization: `Bearer ${as}` }), ...(init.body ? { "content-type": "application/json" } : {}) } });
  const listed = async (): Promise<Listed[]> => {
    const reply = await asMember("/api/quality-member/calls");
    if (reply.status !== 200) throw new Error(`The app answered ${reply.status} to the program's secret. Is it running at ${BASE} with the same QUALITY_MEMBER_SECRET?`);
    return ((await reply.json()) as { calls: Listed[] }).calls;
  };
  const send = async (body: unknown) => {
    const reply = await asMember("/api/quality-member/grades", { method: "POST", body: JSON.stringify(body) });
    return { status: reply.status, saved: reply.status === 200 ? ((await reply.json()) as { saved: number }).saved : -1 };
  };

  const up = await fetch(`${BASE}/login`).catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const before = await qualityMemberSwitch();
  const stamp = new Date();
  const host = `qm-${RUN}-host`;
  const customer = `qm-${RUN}-customer`;
  const person = (id: string, name: string) => ({ id, name, email: `${id}@example.test`, emailVerified: true, adultConfirmedAt: stamp, termsAcceptedAt: stamp, termsVersion: "check", timeZone: "America/New_York" });
  await db.insert(schema.user).values([person(host, "Hidden member check, host"), person(customer, "Hidden member check, customer")]);

  /** A call between the two, written straight to the database. `startsIn` in minutes from now; negative is in the past. */
  async function newCall(startsIn: number, minutes: number, extra: Partial<typeof schema.calls.$inferInsert> = {}) {
    const startsAt = new Date(Math.floor((Date.now() + startsIn * MINUTE) / 1000) * 1000);
    const [call] = await db
      .insert(schema.calls)
      .values({ hostId: host, customerId: customer, startsAt, endsAt: new Date(startsAt.getTime() + minutes * MINUTE), roomName: `qm-${RUN}-${randomUUID()}`, ...extra })
      .returning();
    return call;
  }
  /** One message as the video service would send it about a room, through the attendance door itself. */
  let eventNumber = 0;
  const videoMessage = (call: { roomName: string }, type: string, identity: string | null, sessionId: string | null) =>
    saveAttendance({ provider: VIDEO_PROVIDER, id: `qm-${RUN}-${++eventNumber}`, type, roomName: call.roomName, roomSessionId: "RM_check", participantIdentity: identity, participantSessionId: sessionId, time: new Date() }, "{}");
  const gradesOf = (callId: string) => db.select().from(schema.qualityMemberGrades).where(eq(schema.qualityMemberGrades.callId, callId));
  const session = `check${RUN}aaaa`;
  const lineFor = (callId: string, about: string, grade: string, seq: number, at = Date.now() - 1000) => ({ call: callId, about, grade, score: 2.5, session, seq, at });

  try {
    console.log("\n1. Only the program's secret opens the two private addresses");
    {
      check("no secret: not found", (await asMember("/api/quality-member/calls", {}, null)).status === 404);
      // (The last character is changed to one it is not, whatever it is.)
      check("a wrong secret: not found", (await asMember("/api/quality-member/calls", {}, `${secret.slice(0, -1)}${secret.endsWith("x") ? "y" : "x"}`)).status === 404);
      check("a secret that is only the beginning of the right one: not found", (await asMember("/api/quality-member/calls", {}, secret.slice(0, 20))).status === 404);
      check("grades with no secret: not found", (await asMember("/api/quality-member/grades", { method: "POST", body: "{}" }, null)).status === 404);
      check("grades with a wrong secret: not found", (await asMember("/api/quality-member/grades", { method: "POST", body: "{}" }, "x".repeat(48))).status === 404);
      check("the right secret is answered", (await asMember("/api/quality-member/calls")).status === 200);
    }

    const call = await newCall(-2, 30);
    await videoMessage(call, "room_started", null, null);
    await videoMessage(call, "participant_joined", host, "PA_host_1");

    console.log("\n2. With the switch set to \"off\": no call is named, and nothing is kept");
    {
      await setQualityMember("off");
      check("off: an open call with its host in the room is not named", !(await listed()).some((one) => one.call === call.id));
      const sent = await send({ grades: [lineFor(call.id, host, "good", 1)] });
      check("off: a grade that is sent is answered, and not kept", sent.status === 200 && sent.saved === 0 && (await gradesOf(call.id)).length === 0, `${sent.status} ${sent.saved}`);
    }

    console.log("\n3. \"Record only\": which calls are named");
    await setQualityMember("record");
    {
      const mine = (await listed()).find((one) => one.call === call.id);
      check("an open call with its host in the room is named, with its room and a pass", Boolean(mine?.pass) && mine?.room === call.roomName);

      const claims = JSON.parse(Buffer.from((mine?.pass ?? "..").split(".")[1], "base64url").toString("utf8")) as { sub?: string; kind?: string; nbf?: number; exp?: number; video?: Record<string, unknown> };
      check("the pass is the hidden member's, and a helper program's (so the room closes by itself)", claims.sub === QUALITY_MEMBER_IDENTITY && claims.kind === "agent", `${claims.sub} ${claims.kind}`);
      check("the pass is hidden, for this room only", claims.video?.hidden === true && claims.video?.room === call.roomName && claims.video?.roomJoin === true);
      check("the pass may not send picture, sound or messages", claims.video?.canPublish === false && claims.video?.canPublishData === false);
      check("the pass lives for half a minute", (claims.exp ?? 0) - Math.floor(Date.now() / 1000) <= MEMBER_PASS_SECONDS && (claims.exp ?? 0) > Math.floor(Date.now() / 1000), String((claims.exp ?? 0) - Math.floor(Date.now() / 1000)));

      const empty = await newCall(-2, 30);
      check("a call with nobody in its room is not named", !(await listed()).some((one) => one.call === empty.id));
      await videoMessage(empty, "participant_joined", customer, "PA_customer_1");
      check("once its customer is in the room it is named", (await listed()).some((one) => one.call === empty.id));
      await videoMessage(empty, "participant_left", customer, "PA_customer_1");
      check("once the customer has left again it is no longer named", !(await listed()).some((one) => one.call === empty.id));
      await videoMessage(empty, "participant_joined", customer, "PA_customer_2");
      check("and it is named again when they come back", (await listed()).some((one) => one.call === empty.id));

      const inRoom = async (one: { roomName: string }) => void (await videoMessage(one, "participant_joined", host, `PA_${randomUUID().slice(0, 6)}`));
      const notYet = await newCall(20, 30);
      await inRoom(notYet);
      const over = await newCall(-40, 30);
      await inRoom(over);
      const cancelled = await newCall(-2, 30, { cancelledAt: stamp, cancelledBy: "customer" });
      await inRoom(cancelled);
      const stopped = await newCall(-2, 30, { safetyEndedAt: stamp, safetyEndedBy: host });
      await inRoom(stopped);
      const closed = await newCall(-2, 30, { closedAt: stamp });
      await inRoom(closed);
      const names = (await listed()).map((one) => one.call);
      check("not named: a call whose room has not opened yet", !names.includes(notYet.id));
      check("not named: a call that is over", !names.includes(over.id));
      check("not named: a cancelled call", !names.includes(cancelled.id));
      check("not named: a call stopped with \"End call now\"", !names.includes(stopped.id));
      check("not named: a call whose room was closed", !names.includes(closed.id));

      // A call that ends in 20 seconds: its room is open, and joining is over.
      const ending = await newCall(-10, 10 + 20 / 60);
      await inRoom(ending);
      const last = (await listed()).find((one) => one.call === ending.id);
      check("in a call's last half minute it is named without a pass: stay, do not join", Boolean(last) && last?.pass === null, JSON.stringify(last?.pass ?? null).slice(0, 12));
    }

    console.log("\n4. Which grades are kept");
    {
      const stranger = `qm-${RUN}-stranger`;
      const first = await send({
        grades: [
          lineFor(call.id, host, "poor", 1),
          lineFor(call.id, customer, "excellent", 2),
          lineFor(call.id, stranger, "good", 3),
          lineFor(call.id, QUALITY_MEMBER_IDENTITY, "good", 4),
          lineFor(randomUUID(), host, "good", 5),
          lineFor(call.id, host, "good", 6, call.startsAt.getTime() - 6 * MINUTE),
          lineFor(call.id, host, "good", 7, Date.now() + 5 * MINUTE),
        ],
      });
      const rows = await gradesOf(call.id);
      check("two lines about the call's two people are kept; a stranger, the hidden member itself, an unknown call, a time before the room opened and a time in the future are not", first.status === 200 && first.saved === 2 && rows.length === 2, `${first.status} ${first.saved} ${rows.length}`);
      check("each is saved as \"host\" or \"customer\", with its grade and finer number, and no account id", rows.some((row) => row.about === "host" && row.grade === "poor" && row.score === 2.5) && rows.some((row) => row.about === "customer" && row.grade === "excellent") && !JSON.stringify(rows).includes(host));
      const again = await send({ grades: [lineFor(call.id, host, "poor", 1), lineFor(call.id, customer, "excellent", 2)] });
      check("the same lines sent again are saved once", again.saved === 0 && (await gradesOf(call.id)).length === 2, String(again.saved));

      const refused = [{ grades: [lineFor(call.id, host, "unknown", 9)] }, { grades: [{ ...lineFor(call.id, host, "good", 9), session: "x" }] }, { grades: "many" }];
      const answers = await Promise.all(refused.map((body) => send(body)));
      check("what is not what the program sends is refused whole, and nothing of it is kept", answers.every((answer) => answer.status === 400) && (await gradesOf(call.id)).length === 2, answers.map((answer) => answer.status).join(" "));
      const notJson = await asMember("/api/quality-member/grades", { method: "POST", body: "not json" });
      check("something unreadable is refused", notJson.status === 400);
      const notAMoment = await send({ grades: [lineFor(call.id, host, "good", 9, 9e15)] });
      check("a time that is no moment at all is refused, not left to fail", notAMoment.status === 400, String(notAMoment.status));

      // A call that was ended two minutes ago, before its booked end: what the program saw before that is kept, what it claims to have seen after is not.
      const endedEarly = await newCall(-10, 30, { safetyEndedAt: new Date(Date.now() - 2 * MINUTE), closedAt: new Date(Date.now() - 2 * MINUTE) });
      const late = await send({ grades: [lineFor(endedEarly.id, host, "good", 1, Date.now() - 3 * MINUTE), lineFor(endedEarly.id, host, "good", 2, Date.now() - MINUTE)] });
      const keptOfEnded = await gradesOf(endedEarly.id);
      check("of a call that ended early, a line from before the end is kept and a line from after it is not", late.saved === 1 && keptOfEnded.length === 1 && keptOfEnded[0].seq === 1, `${late.saved} ${keptOfEnded.map((row) => row.seq).join(",")}`);
    }

    console.log("\n5. A sign-up the program gave up is told to the founder, once");
    {
      const keyStart = `quality-member-fault:${call.id}:`;
      const told = () => db.select({ key: schema.emailOutbox.dedupeKey, body: schema.emailOutbox.body }).from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `${keyStart}%`));
      const admins = await db.select({ id: schema.admins.userId }).from(schema.admins);
      await send({ faults: [{ call: call.id, about: host, what: "media_arrived" }] });
      const once = await told();
      check("every admin gets one email about it, naming the call and whose stream", admins.length > 0 && once.length === admins.length && once.every((email) => email.body.includes(call.id) && email.body.includes("the host's stream")), `${once.length} of ${admins.length}`);
      check("the email holds no account id", !once.some((email) => email.body.includes(host)));
      await send({ faults: [{ call: call.id, about: host, what: "media_arrived" }] });
      check("told again, no second email", (await told()).length === once.length);
      await send({ faults: [{ call: call.id, about: `qm-${RUN}-stranger`, what: "media_arrived" }] });
      check("a fault about someone who is not on the call is not passed on", (await told()).length === once.length);
    }

    console.log("\n6. The attendance door does not keep messages about the hidden member");
    {
      const eventsOf = () => db.select().from(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, call.id));
      const count = (await eventsOf()).length;
      const kept = await videoMessage(call, "participant_joined", QUALITY_MEMBER_IDENTITY, "PA_member_1");
      const keptLeft = await videoMessage(call, "participant_left", QUALITY_MEMBER_IDENTITY, "PA_member_1");
      check("\"the hidden member joined\" and \"left\" are not kept", kept === false && keptLeft === false && (await eventsOf()).length === count);
      check("a message about a person of the call is still kept", (await videoMessage(call, "participant_joined", customer, "PA_customer_9")) === true && (await eventsOf()).length === count + 1);
    }

    console.log("\n7. The record worked out from the lines");
    {
      const recorded = await newCall(-12, 30);
      await videoMessage(recorded, "participant_joined", host, "PA_host_r");
      const from = recorded.startsAt.getTime();
      const grades = [];
      // The host: good for 3 minutes, then poor for 4. The customer: excellent throughout. Confirmed every 30 seconds.
      for (let second = 0, seq = 1; second < 7 * 60; second += 30, seq++) {
        grades.push(lineFor(recorded.id, host, second < 180 ? "good" : "poor", seq, from + second * 1000));
        grades.push(lineFor(recorded.id, customer, "excellent", 1000 + seq, from + second * 1000));
      }
      const sent = await send({ grades });
      const record = await loadServerRecord(recorded);
      check("28 lines are kept", sent.saved === 28, String(sent.saved));
      check("the host: 3 minutes good, 4 minutes poor (the last line holds for 45 seconds)", record.host.good === 180 && record.host.poor === 255, `${record.host.good} ${record.host.poor}`);
      check("the customer: excellent for the same time", record.customer.excellent === 435, String(record.customer.excellent));
      check("the host's connection was bad while the customer's was fine for 4 minutes and 15 seconds", record.hostBadCustomerFineSeconds === 255 && record.bothKnownSeconds === 435, `${record.hostBadCustomerFineSeconds} ${record.bothKnownSeconds}`);
    }

    console.log("\n8. Grades are removed 60 days after the call");
    {
      const longAgo = new Date(Date.now() - (KEEP_NOTES_DAYS + 1) * 24 * 60 * MINUTE);
      const old = await newCall(0, 30, { startsAt: new Date(longAgo.getTime() - 30 * MINUTE), endsAt: longAgo, closedAt: longAgo });
      await db.insert(schema.qualityMemberGrades).values({ callId: old.id, about: "host", grade: "good", score: 4, memberSession: session, seq: 1, seenAt: new Date(longAgo.getTime() - MINUTE) });
      await removeOldMemberGrades(new Date());
      check("the grades of a call that ended 61 days ago are gone", (await gradesOf(old.id)).length === 0);
      check("the grades of today's call are still there", (await gradesOf(call.id)).length === 2);
    }

    console.log("\n9. Switched off again: nothing is named, whatever is in the rooms");
    {
      await setQualityMember("off");
      check("off: no call of this run is named", !(await listed()).some((one) => one.room.startsWith(`qm-${RUN}-`)));
    }
  } finally {
    // Whatever happened: the switch goes back to where it stood, and everything this run made is removed.
    await setQualityMember(before);
    const calls = (await db.select({ id: schema.calls.id }).from(schema.calls).where(like(schema.calls.roomName, `qm-${RUN}-%`))).map((one) => one.id);
    if (calls.length > 0) {
      await db.delete(schema.qualityMemberGrades).where(inArray(schema.qualityMemberGrades.callId, calls));
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, calls));
      for (const id of calls) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `quality-member-fault:${id}:%`));
      await db.delete(schema.calls).where(inArray(schema.calls.id, calls));
    }
    await db.delete(schema.user).where(inArray(schema.user.id, [host, customer]));
  }

  console.log("\nNot covered here, because it needs the video service, two browsers and the program itself: that the two people never see the hidden member, that no sound or picture arrives, and that the room closes as before. That is the real run described in docs/module-record.md.");
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
