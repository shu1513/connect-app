/**
 * Testing tool: the two reminders to a host who has earnings ready and gives no sign of life
 * (plans/79-silent-host-is-sent-her-earnings.md, part 2), against the local database. It makes its
 * own people, calls and charges, writes nothing about anybody else, needs neither Stripe nor the
 * running app, sends no real email, and removes what it made.
 *
 * Usage: npx tsx scripts/earnings-reminder-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { writeEarningsReminders } = await import("../src/lib/payments/earnings-reminders");
  const { earningsReminderKey } = await import("../src/lib/payments/earnings-reminder-rules");
  const { noteHostActive } = await import("../src/lib/profiles/last-active");
  const { deliverEmails } = await import("../src/lib/notifications/delivery");

  const real = new Date();
  const ids: string[] = [];
  const callIds: string[] = [];
  const emailOf = (kind: string) => `earnrem-${RUN}-${kind}@example.test`;
  async function person(kind: string, host: boolean): Promise<string> {
    const id = `er-${RUN}-${kind}`;
    await db.insert(schema.user).values({ id, name: kind[0].toUpperCase() + kind.slice(1), email: emailOf(kind), emailVerified: true, adultConfirmedAt: real, termsAcceptedAt: real, termsVersion: "check", timeZone: "America/New_York" });
    ids.push(id);
    if (host) await db.insert(schema.hostProfiles).values({ userId: id, handle: `er${RUN}${kind}`, handleKey: `er${RUN}${kind}`, displayName: `Host ${kind}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: real });
    return id;
  }
  /** A call long ago whose charge is the host's to collect: `share` cents of it are hers. */
  async function earned(hostId: string, customerId: string, share: number) {
    const startsAt = new Date(real.getTime() - 200 * DAY - callIds.length * 60 * MIN);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    const [call] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `earnrem-${randomUUID()}`, closedAt: endsAt }).returning({ id: schema.calls.id });
    callIds.push(call.id);
    const fee = 26;
    await db.insert(schema.payments).values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2000, bookedCents: share + fee, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: share + fee, chargedAt: endsAt, originalFeeCents: fee, originalHostShareCents: share, transferDueAt: new Date(endsAt.getTime() + 7 * DAY) });
  }
  const dateOf = async (id: string) => (await db.select({ at: schema.user.hostLastActiveAt }).from(schema.user).where(eq(schema.user.id, id)))[0].at;
  const mailsTo = (kind: string) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, emailOf(kind)));
  const round = (now: Date) => writeEarningsReminders(now, { hostIds: ids });

  try {
    const maria = await person("maria", false);
    const tom = await person("tom", true);
    await earned(tom, maria, 4000);
    // Tom's last sign of life. The clock is pretended from here on.
    const last = new Date(real.getTime() - 30 * DAY - MIN);
    const after = (days: number, ms = 0) => new Date(last.getTime() + days * DAY + ms);
    await noteHostActive(tom, last);

    console.log("\n1. Day 29: nothing. Day 30: the first reminder, once");
    {
      check("on day 29 nothing is written", (await round(after(30, -MIN))) === 0 && (await mailsTo("tom")).length === 0);
      const written = await round(after(30));
      const [mail] = await mailsTo("tom");
      check("on day 30 one reminder is written", written === 1 && (await mailsTo("tom")).length === 1, written);
      check("it names what is ready and where to sign in", mail?.subject === `You have $40.00 waiting at ${APP_NAME}` && mail.body.includes(`You have $40.00 waiting at ${APP_NAME}. Sign in to collect it:`) && /\/host\n/.test(mail.body), mail?.subject);
      check("it asks for no address", !/address/i.test(mail?.body.split("—")[0] ?? "address"));
      check("it is a reminder like the others: the link that stops reminders, and the one-click header", mail?.body.includes("To stop reminder emails: ") === true && (mail.headers ?? "").includes("List-Unsubscribe"));
      check("it is dropped if it cannot be sent before day 60", mail?.expiresAt?.getTime() === after(60).getTime());
      check("its key carries the date it was counted from", mail?.dedupeKey === earningsReminderKey(tom, last, "first"));
      check("a second round the same day writes nothing", (await round(after(30, MIN))) === 0 && (await mailsTo("tom")).length === 1);
      check("the reminder did not move his last active date", (await dateOf(tom))?.getTime() === last.getTime());
    }

    console.log("\n2. Day 59: nothing more. Day 60: the second reminder. Never a third");
    {
      check("on day 59 nothing more is written", (await round(after(60, -MIN))) === 0 && (await mailsTo("tom")).length === 1);
      const written = await round(after(60));
      const mails = await mailsTo("tom");
      const second = mails.find((mail) => mail.dedupeKey === earningsReminderKey(tom, last, "second"));
      check("on day 60 the second reminder is written", written === 1 && mails.length === 2 && second !== undefined, written);
      check("it is dropped if it cannot be sent before day 90", second?.expiresAt?.getTime() === after(90).getTime());
      let more = 0;
      for (const day of [61, 75, 89, 90, 91, 120, 400]) more += await round(after(day));
      check("on days 61, 75, 89, 90, 91, 120 and 400 nothing is written: two reminders only", more === 0 && (await mailsTo("tom")).length === 2, more);
      check("his last active date still stands", (await dateOf(tom))?.getTime() === last.getTime());
    }

    console.log("\n3. A sign of life starts the count again");
    {
      const back = after(61);
      await noteHostActive(tom, back);
      check("Tom signs in on day 61: his date moves", (await dateOf(tom))?.getTime() === back.getTime());
      const from = (days: number, ms = 0) => new Date(back.getTime() + days * DAY + ms);
      check("29 days after that visit nothing is written", (await round(from(30, -MIN))) === 0 && (await mailsTo("tom")).length === 2);
      check("30 days after it he gets a first reminder again", (await round(from(30))) === 1 && (await mailsTo("tom")).some((mail) => mail.dedupeKey === earningsReminderKey(tom, back, "first")));
      check("and 60 days after it a second", (await round(from(60))) === 1 && (await mailsTo("tom")).length === 4);
    }

    console.log("\n4. Who gets none");
    {
      const nora = await person("nora", true);
      await earned(nora, maria, 20);
      const olga = await person("olga", true);
      await earned(olga, maria, 4000);
      await db.update(schema.user).set({ reminderEmails: false }).where(eq(schema.user.id, olga));
      const quinn = await person("quinn", true);
      await earned(quinn, maria, 4000);
      await db.update(schema.user).set({ closedAt: real }).where(eq(schema.user.id, quinn));
      const pete = await person("pete", true);
      const rita = await person("rita", true);
      await earned(rita, maria, 4000);
      // Jun hosts from Japan: her customers' cards are charged in her own name, so her money is not at Connect (plans/78).
      const jun = await person("jun", true);
      await earned(jun, maria, 4000);
      await db.update(schema.payments).set({ sellerCountry: "JP", sellerAccountId: `acct_check${RUN}jun` }).where(eq(schema.payments.callId, callIds.at(-1)!));
      await db.update(schema.hostProfiles).set({ country: "JP" }).where(eq(schema.hostProfiles.userId, jun));
      // Kei moved from London to Tokyo (plan 83, part 3, piece 3b): what she earned before the move is still at
      // Connect. The reminder goes by where the money is, not by where she lives today.
      const kei = await person("kei", true);
      await earned(kei, maria, 4000);
      await db.update(schema.hostProfiles).set({ country: "JP" }).where(eq(schema.hostProfiles.userId, kei));
      for (const id of [nora, olga, quinn, pete, jun, kei]) await noteHostActive(id, last);
      // (Rita's date was never written. It cannot happen for a host, but then nothing may be sent either.)
      const written = await round(after(45));
      check("a host with 20 cents ready gets none: her own press could not collect it", (await mailsTo("nora")).length === 0);
      check("a host who switched reminder emails off gets none", (await mailsTo("olga")).length === 0);
      check("a host whose account is closed gets none", (await mailsTo("quinn")).length === 0);
      check("a host with nothing ready gets none", (await mailsTo("pete")).length === 0);
      check("a host without a date gets none", (await mailsTo("rita")).length === 0);
      check("a host whose money is not at Connect gets none", (await mailsTo("jun")).length === 0);
      check("a host who moved to one of the six countries is reminded of what Connect still holds for her", (await mailsTo("kei")).length === 1);
      check("Maria, who only books calls, gets none, and nobody else was written to", (await mailsTo("maria")).length === 0 && written === 1, written);
      await db.update(schema.user).set({ reminderEmails: true }).where(eq(schema.user.id, olga));
      check("once reminder emails are on again, she gets the one that is due", (await round(after(45, MIN))) === 1 && (await mailsTo("olga")).length === 1);
      await earned(nora, maria, 500);
      check("once more than 25 cents is ready, the host with 20 cents gets one, for the whole sum", (await round(after(45, 2 * MIN))) === 1 && (await mailsTo("nora"))[0]?.subject === `You have $5.20 waiting at ${APP_NAME}`, (await mailsTo("nora"))[0]?.subject);
    }

    console.log("\n5. At the moment of sending");
    {
      const sent: { to: string; headers: Record<string, string>; text: string }[] = [];
      const pretend = async (email: { to: string; headers: Record<string, string>; text: string }) => {
        sent.push(email);
        return { ok: true as const, providerId: `earnrem-${RUN}` };
      };
      // Three hosts whose first reminder is due today, by the real clock.
      const due = new Date(real.getTime() - 31 * DAY);
      const uma = await person("uma", true);
      const vic = await person("vic", true);
      const wes = await person("wes", true);
      for (const id of [uma, vic, wes]) {
        await earned(id, maria, 4000);
        await noteHostActive(id, due);
      }
      check("each of three hosts has a reminder written", (await writeEarningsReminders(new Date(), { hostIds: [uma, vic, wes] })) === 3);
      // Vic signs in before his reminder leaves; Wes switches reminders off.
      await noteHostActive(vic, new Date());
      await db.update(schema.user).set({ reminderEmails: false }).where(eq(schema.user.id, wes));
      await deliverEmails(new Date(Date.now() + 1000), pretend, { toLike: `earnrem-${RUN}-%` });
      const state = async (kind: string) => (await mailsTo(kind)).map((mail) => `${mail.status}: ${mail.lastError ?? ""}`).join(" | ");
      const toUma = sent.find((mail) => mail.to === emailOf("uma"));
      check("Uma's reminder is sent, with the one-click header", toUma !== undefined && "List-Unsubscribe" in toUma.headers && toUma.text.includes("To stop reminder emails: "), await state("uma"));
      check("Vic gave a sign of life meanwhile: his reminder is not sent", !sent.some((mail) => mail.to === emailOf("vic")) && (await state("vic")).includes("the host has given a sign of life since"), await state("vic"));
      check("Wes switched reminders off meanwhile: his is not sent", !sent.some((mail) => mail.to === emailOf("wes")) && (await state("wes")).includes("reminders are switched off"), await state("wes"));
      check("sending a reminder did not move Uma's last active date", (await dateOf(uma))?.getTime() === due.getTime());
    }
  } finally {
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `earnrem-${RUN}-%`));
    if (callIds.length > 0) {
      await db.delete(schema.payments).where(inArray(schema.payments.callId, callIds));
      await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    }
    if (ids.length > 0) {
      await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
      await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
      await db.delete(schema.user).where(inArray(schema.user.id, ids));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
