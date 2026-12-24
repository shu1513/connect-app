/**
 * Testing tool: the one email to a host who has gone quiet (plans/170-quiet-host-email.md), against the local
 * database. It makes its own people, calls and charges, writes nothing about anybody else, needs neither Stripe
 * nor the running app, sends no real email, and removes what it made.
 *
 * Usage: npx tsx scripts/quiet-host-email-check.ts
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
const ADDRESS = `${APP_NAME} check ${RUN}, 1 Main Street, Springfield`;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${String(detail)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { writeQuietHostEmails } = await import("../src/lib/profiles/quiet-host-email");
  const { quietHostKey } = await import("../src/lib/profiles/quiet-host-rules");
  const { noteHostActive } = await import("../src/lib/profiles/last-active");
  const { deliverEmails } = await import("../src/lib/notifications/delivery");
  const { stopMarketingWithToken, unsubscribeWithToken } = await import("../src/lib/notifications/unsubscribe");

  const real = new Date();
  const ids: string[] = [];
  const callIds: string[] = [];
  const emailOf = (kind: string) => `quiethost-${RUN}-${kind}@example.test`;
  async function person(kind: string, host: boolean): Promise<string> {
    const id = `qh-${RUN}-${kind}`;
    await db.insert(schema.user).values({ id, name: kind[0].toUpperCase() + kind.slice(1), email: emailOf(kind), emailVerified: true, adultConfirmedAt: real, termsAcceptedAt: real, termsVersion: "check", timeZone: "America/New_York" });
    ids.push(id);
    if (host) await db.insert(schema.hostProfiles).values({ userId: id, handle: `qh${RUN}${kind}`, handleKey: `qh${RUN}${kind}`, displayName: `Host ${kind}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: real });
    return id;
  }
  /** A call long ago whose charge is the host's to collect: `share` cents of it are hers, and still at Connect. */
  async function earned(hostId: string, customerId: string, share: number) {
    const startsAt = new Date(real.getTime() - 200 * DAY - callIds.length * 60 * MIN);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    const [call] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `quiethost-${randomUUID()}`, closedAt: endsAt }).returning({ id: schema.calls.id });
    callIds.push(call.id);
    const fee = 26;
    await db.insert(schema.payments).values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2000, bookedCents: share + fee, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: share + fee, chargedAt: endsAt, originalFeeCents: fee, originalHostShareCents: share, transferDueAt: new Date(endsAt.getTime() + 7 * DAY) });
  }
  const row = async (id: string) => (await db.select().from(schema.user).where(eq(schema.user.id, id)))[0];
  const mailsTo = (kind: string) => db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.to, emailOf(kind)));
  const round = (now: Date) => writeQuietHostEmails(now, { hostIds: ids });
  const addressBefore = process.env.QUIET_HOST_EMAILS_ADDRESS;

  try {
    const maria = await person("maria", false);
    const maya = await person("maya", true);
    // Maya's last sign of life. The clock is pretended from here on.
    const last = new Date(real.getTime() - 45 * DAY - MIN);
    const after = (days: number, ms = 0) => new Date(last.getTime() + days * DAY + ms);
    await noteHostActive(maya, last);

    console.log("\n1. Without a postal address nothing is written");
    {
      delete process.env.QUIET_HOST_EMAILS_ADDRESS;
      check("on day 45, with no address, nothing is written", (await round(after(45))) === 0 && (await mailsTo("maya")).length === 0);
      process.env.FOLLOW_EMAILS_ADDRESS = ADDRESS;
      process.env.TIME_OPENS_EMAILS_ADDRESS = ADDRESS;
      check("the address of the follower emails or of the \"a time opened\" emails does not switch it on", (await round(after(45))) === 0 && (await mailsTo("maya")).length === 0);
      delete process.env.FOLLOW_EMAILS_ADDRESS;
      delete process.env.TIME_OPENS_EMAILS_ADDRESS;
      process.env.QUIET_HOST_EMAILS_ADDRESS = ADDRESS;
    }

    console.log("\n2. Day 44: nothing. Day 45: the email, once");
    {
      check("on day 44 nothing is written", (await round(after(45, -MIN))) === 0 && (await mailsTo("maya")).length === 0);
      const written = await round(after(45));
      const [mail] = await mailsTo("maya");
      check("on day 45 one email is written", written === 1 && (await mailsTo("maya")).length === 1, written);
      check("its words are the founder's", mail?.subject === "Your page is still here" && mail.body.startsWith("Hi Maya,\n\nYour followers would love to talk with you. Open a few hours and let them book a call:\n") && /\/host\n/.test(mail.body), mail?.subject);
      check("it says who sends it and where they are, and that it is an advertisement", mail?.body.includes(`${APP_NAME} · ${ADDRESS}\nAdvertisement. To stop emails like this: `) === true);
      check("its link stops advertising emails, not reminders, and mail programs get the one-click header", /\/unsubscribe\?token=[A-Za-z0-9_-]{20,}&what=marketing$/.test(mail?.body ?? "") && (mail?.headers ?? "").includes("List-Unsubscribe") && (mail?.headers ?? "").includes("what=marketing"), mail?.body.split("\n").at(-1));
      check("it promises no money", !/\$|earn|income/i.test(mail?.body ?? "$"));
      check("it is dropped if it cannot be sent before day 90", mail?.expiresAt?.getTime() === after(90).getTime());
      check("its key carries the date it was counted from", mail?.dedupeKey === quietHostKey(maya, last));
      let more = 0;
      for (const day of [45.5, 46, 60, 89, 90, 91, 120, 400]) more += await round(after(day));
      check("later the same day, and on days 46, 60, 89, 90, 91, 120 and 400, nothing more is written: one email only", more === 0 && (await mailsTo("maya")).length === 1, more);
      check("the email did not move her last active date", (await row(maya)).hostLastActiveAt?.getTime() === last.getTime());
    }

    console.log("\n3. She comes back and goes quiet again: one more");
    {
      const back = after(50);
      await noteHostActive(maya, back);
      const from = (days: number, ms = 0) => new Date(back.getTime() + days * DAY + ms);
      check("44 days after that visit nothing is written", (await round(from(45, -MIN))) === 0 && (await mailsTo("maya")).length === 1);
      check("45 days after it she gets one more", (await round(from(45))) === 1 && (await mailsTo("maya")).some((mail) => mail.dedupeKey === quietHostKey(maya, back)) && (await mailsTo("maya")).length === 2);
    }

    console.log("\n4. Who gets none");
    {
      const set = (id: string, values: Partial<typeof schema.user.$inferInsert>) => db.update(schema.user).set(values).where(eq(schema.user.id, id));
      const profile = (id: string, values: Partial<typeof schema.hostProfiles.$inferInsert>) => db.update(schema.hostProfiles).set(values).where(eq(schema.hostProfiles.userId, id));
      const hosts: Record<string, string> = {};
      for (const kind of ["lena", "pia", "quinn", "dora", "paula", "ava", "olga", "tom", "nora", "rita", "ruth", "kate", "june"]) hosts[kind] = await person(kind, true);
      await profile(hosts.lena, { country: "GB" });
      await profile(hosts.pia, { status: "pending" });
      await set(hosts.quinn, { closedAt: real });
      await set(hosts.dora, { closedAt: real, deletedByOwnerAt: real });
      await set(hosts.paula, { pausedAt: real });
      await profile(hosts.ava, { callsPausedAt: real, callsPauseLift: "host", callsPauseReason: "away" });
      await set(hosts.olga, { marketingEmails: false });
      await earned(hosts.tom, maria, 4000);
      await earned(hosts.nora, maria, 20);
      // June moved here from Australia: what she earned there is in her own Stripe account, not at Connect (plans/78).
      await earned(hosts.june, maria, 4000);
      await db.update(schema.payments).set({ sellerCountry: "AU", sellerAccountId: `acct_check${RUN}june` }).where(eq(schema.payments.callId, callIds.at(-1)!));
      // Kate switched her call reminders off. That is another choice: she still gets this email.
      await set(hosts.kate, { reminderEmails: false });
      for (const [kind, id] of Object.entries(hosts)) if (kind !== "rita" && kind !== "ruth") await noteHostActive(id, last);
      // (Rita's date was never written. It cannot happen for a host, but then nothing may be sent either.)
      // Ruth left long ago: on the day the email is switched on she has been quiet for 95 days.
      await noteHostActive(hosts.ruth, after(-50));
      await noteHostActive(maria, last);
      const written = await round(after(45));
      check("a host in the United Kingdom gets none", (await mailsTo("lena")).length === 0);
      check("a host whose page is not approved gets none", (await mailsTo("pia")).length === 0);
      check("a host whose account is closed gets none", (await mailsTo("quinn")).length === 0);
      check("a host who deleted her account gets none", (await mailsTo("dora")).length === 0);
      check("a host whose account is paused gets none", (await mailsTo("paula")).length === 0);
      check("a host who is paused for being away gets none: she got that email", (await mailsTo("ava")).length === 0);
      check("a host who stopped these emails gets none", (await mailsTo("olga")).length === 0);
      check("a host with $40.00 waiting gets none: she is reminded of her money instead", (await mailsTo("tom")).length === 0);
      check("a host with 20 cents waiting gets none either", (await mailsTo("nora")).length === 0);
      check("a host without a date gets none", (await mailsTo("rita")).length === 0);
      check("a host who has been quiet for 95 days gets none", (await mailsTo("ruth")).length === 0);
      check("a host who switched reminder emails off still gets this one", (await mailsTo("kate")).length === 1);
      check("a host whose only money is in her own Stripe account gets it: nothing waits at Connect", (await mailsTo("june")).length === 1);
      check("Maria, who only books calls, gets none, and nobody else was written to", (await mailsTo("maria")).length === 0 && written === 2, written);
      await profile(hosts.lena, { country: "US" });
      check("the same host in the United States gets it", (await round(after(45, MIN))) === 1 && (await mailsTo("lena")).length === 1);
    }

    console.log("\n5. The link in the email");
    {
      const before = await row(maya);
      check("an unknown link stops nothing", (await stopMarketingWithToken("x".repeat(24))) === false && (await stopMarketingWithToken("")) === false);
      check("Maya presses \"Stop these emails\": advertising emails are off", (await stopMarketingWithToken(before.unsubscribeToken ?? "")) === true && (await row(maya)).marketingEmails === false);
      check("her call reminders are left as they were", (await row(maya)).reminderEmails === true);
      await noteHostActive(maya, new Date(last.getTime() + 200 * DAY));
      check("quiet once more, she gets nothing", (await round(new Date(last.getTime() + 245 * DAY))) === 0 && (await mailsTo("maya")).length === 2);
      // The other way round: the link of a reminder email does not stop this kind.
      const zoe = await person("zoe", true);
      await noteHostActive(zoe, last);
      check("Zoe gets the email", (await round(after(45))) === 1);
      const token = (await row(zoe)).unsubscribeToken ?? "";
      check("the reminder link with her secret switches reminders off and leaves advertising emails on", (await unsubscribeWithToken(token)) === true && (await row(zoe)).reminderEmails === false && (await row(zoe)).marketingEmails === true);
    }

    console.log("\n6. At the moment of sending");
    {
      const sent: { to: string; headers: Record<string, string>; text: string }[] = [];
      const pretend = async (email: { to: string; headers: Record<string, string>; text: string }) => {
        sent.push(email);
        return { ok: true as const, providerId: `quiethost-${RUN}` };
      };
      // Hosts whose email is due today, by the real clock.
      const due = new Date(real.getTime() - 46 * DAY);
      const kinds = ["uma", "vic", "wes", "xena", "yara", "abby", "cara", "bea", "dana"];
      const host: Record<string, string> = {};
      for (const kind of kinds) {
        host[kind] = await person(kind, true);
        await noteHostActive(host[kind], due);
      }
      check("each of nine hosts has an email written", (await writeQuietHostEmails(new Date(), { hostIds: Object.values(host) })) === 9);
      // Before the emails leave: Vic signs in, Wes presses the link, Xena is paused for being away, Yara's account is
      // closed, Abby changes her email address, and a customer's payment for Cara comes in.
      await noteHostActive(host.vic, new Date());
      await stopMarketingWithToken((await row(host.wes)).unsubscribeToken ?? "");
      await db.update(schema.hostProfiles).set({ callsPausedAt: real, callsPauseLift: "host", callsPauseReason: "away" }).where(eq(schema.hostProfiles.userId, host.xena));
      await db.update(schema.user).set({ closedAt: real }).where(eq(schema.user.id, host.yara));
      await db.update(schema.user).set({ email: `quiethost-${RUN}-abby2@example.test` }).where(eq(schema.user.id, host.abby));
      await earned(host.cara, maria, 4000);
      // Bea's and Dana's emails are held back for the next part.
      await db.update(schema.emailOutbox).set({ nextAttemptAt: new Date(Date.now() + DAY) }).where(inArray(schema.emailOutbox.to, [emailOf("bea"), emailOf("dana")]));
      await deliverEmails(new Date(Date.now() + 1000), pretend, { toLike: `quiethost-${RUN}-%` });
      const state = async (kind: string) => (await mailsTo(kind)).map((mail) => `${mail.status}: ${mail.lastError ?? ""}`).join(" | ");
      const toUma = sent.find((mail) => mail.to === emailOf("uma"));
      check("Uma's email is sent, with the address, the word \"Advertisement\" and the one-click header", toUma !== undefined && "List-Unsubscribe" in toUma.headers && toUma.text.includes(`${APP_NAME} · ${ADDRESS}\nAdvertisement. To stop emails like this: `), await state("uma"));
      check("Vic gave a sign of life meanwhile: his is not sent", !sent.some((mail) => mail.to === emailOf("vic")) && (await state("vic")).includes("the host has given a sign of life since"), await state("vic"));
      check("Wes stopped these emails meanwhile: his is not sent", !sent.some((mail) => mail.to === emailOf("wes")) && (await state("wes")).includes("the host has stopped these emails"), await state("wes"));
      check("Xena was paused meanwhile: hers is not sent", !sent.some((mail) => mail.to === emailOf("xena")) && (await state("xena")).includes("the host's hosting is paused"), await state("xena"));
      check("Yara's account was closed meanwhile: hers is not sent", !sent.some((mail) => mail.to === emailOf("yara")) && (await state("yara")).includes("the account is closed"), await state("yara"));
      check("Abby changed her address meanwhile: nothing goes to the old one", !sent.some((mail) => mail.to === emailOf("abby")) && (await state("abby")).includes("their address has changed"), await state("abby"));
      check("money came in for Cara meanwhile: hers is not sent", !sent.some((mail) => mail.to === emailOf("cara")) && (await state("cara")).includes("money is waiting for the host at Connect"), await state("cara"));
      check("sending did not move Uma's last active date", (await row(host.uma)).hostLastActiveAt?.getTime() === due.getTime());
      // The postal address is corrected before Bea's email leaves: hers still carries the old one, which only ends the same.
      await db.update(schema.emailOutbox).set({ nextAttemptAt: new Date(Date.now() - MIN) }).where(eq(schema.emailOutbox.to, emailOf("bea")));
      process.env.QUIET_HOST_EMAILS_ADDRESS = "1 Main Street, Springfield";
      await deliverEmails(new Date(Date.now() + 1000), pretend, { toLike: `quiethost-${RUN}-%` });
      check("with the postal address changed, Bea's email with the old one is not sent", !sent.some((mail) => mail.to === emailOf("bea")) && (await state("bea")).includes("no postal address yet"), await state("bea"));
      // And it is taken away before Dana's leaves.
      await db.update(schema.emailOutbox).set({ nextAttemptAt: new Date(Date.now() - MIN) }).where(eq(schema.emailOutbox.to, emailOf("dana")));
      delete process.env.QUIET_HOST_EMAILS_ADDRESS;
      await deliverEmails(new Date(Date.now() + 1000), pretend, { toLike: `quiethost-${RUN}-%` });
      check("with the postal address taken away, Dana's email is not sent", !sent.some((mail) => mail.to === emailOf("dana")) && (await state("dana")).includes("no postal address yet"), await state("dana"));
    }
  } finally {
    if (addressBefore === undefined) delete process.env.QUIET_HOST_EMAILS_ADDRESS;
    else process.env.QUIET_HOST_EMAILS_ADDRESS = addressBefore;
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `quiethost-${RUN}-%`));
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
