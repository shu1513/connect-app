/**
 * Testing tool: the founder's list of earnings that still wait for their host
 * (plans/79-silent-host-is-sent-her-earnings.md, part 5), against the local database. It makes its
 * own people, calls and charges, writes nothing about anybody else, moves no money, needs no
 * Stripe, and removes what it made.
 *
 * With --app=<address> it also opens the founder's page and the download in the running app (the
 * app must run on the same database): not signed in, and as the test admin if that login is set up
 * (test-accounts.local.md in the folder the script is run from, with the admin's second step).
 *
 * Usage: npx tsx scripts/waiting-earnings-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { eq, inArray, like } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";
import { totpCode } from "./totp";
import { APP_NAME, APP_NAME_IN_ADDRESSES } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? null;
const RUN = randomUUID().slice(0, 8);
const MIN = 60_000;
const DAY = 24 * 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && detail ? `  (${String(detail).slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const { waitingEarningsList } = await import("../src/lib/payments/waiting-earnings");
  const { waitingEarningsCsv } = await import("../src/lib/payments/waiting-earnings-rules");
  const { noteHostActive } = await import("../src/lib/profiles/last-active");

  const real = new Date();
  const ids: string[] = [];
  const callIds: string[] = [];
  const tryIds: string[] = [];
  const emailOf = (kind: string) => `waitearn-${RUN}-${kind}@example.test`;
  async function person(kind: string, host: boolean): Promise<string> {
    const id = `we-${RUN}-${kind}`;
    await db.insert(schema.user).values({ id, name: kind[0].toUpperCase() + kind.slice(1), email: emailOf(kind), emailVerified: true, adultConfirmedAt: real, termsAcceptedAt: real, termsVersion: "check", timeZone: "America/New_York" });
    ids.push(id);
    if (host) await db.insert(schema.hostProfiles).values({ userId: id, handle: `we${RUN}${kind}`, handleKey: `we${RUN}${kind}`, displayName: `Host ${kind}`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: real });
    return id;
  }
  /** A call `daysAgo` days ago whose charge is the host's to collect: `share` cents of it are hers. */
  async function earned(hostId: string, customerId: string, share: number, daysAgo: number) {
    const startsAt = new Date(real.getTime() - daysAgo * DAY - callIds.length * 60 * MIN);
    const endsAt = new Date(startsAt.getTime() + 30 * MIN);
    const [call] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `waitearn-${randomUUID()}`, closedAt: endsAt }).returning({ id: schema.calls.id });
    callIds.push(call.id);
    const fee = 26;
    const [payment] = await db
      .insert(schema.payments)
      .values({ callId: call.id, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 2000, bookedCents: share + fee, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: share + fee, chargedAt: endsAt, originalFeeCents: fee, originalHostShareCents: share, transferDueAt: new Date(endsAt.getTime() + 7 * DAY) })
      .returning({ id: schema.payments.id });
    return payment.id;
  }
  const silentFor = (id: string, days: number) => noteHostActive(id, new Date(real.getTime() - days * DAY - MIN));
  /** The lines of this run's own people, in the list's order. */
  const mine = async (now = real) => (await waitingEarningsList(now)).filter((line) => ids.includes(line.hostId));
  const lineOf = async (id: string, now = real) => (await mine(now)).find((line) => line.hostId === id);

  try {
    const maria = await person("maria", false);

    console.log("\n1. A host whose 90 days are over, with earnings still here");
    const tom = await person("tom", true);
    await earned(tom, maria, 4000, 200);
    await silentFor(tom, 90);
    {
      const dayBefore = new Date(real.getTime() - 2 * MIN);
      check("one minute before the 90 days are over he is not on the list", (await lineOf(tom, dayBefore)) === undefined);
      const line = await lineOf(tom);
      check("once they are over he is on it, as an open account without a sign of life", line?.account === "silent", line?.account);
      check("with what waits, what is ready, and since when", line?.waitingCents === 4000 && line.readyCents === 4000 && line.oldestAt !== null && Math.abs(line.oldestAt.getTime() - (real.getTime() - 200 * DAY)) < DAY, `${line?.waitingCents} ${line?.readyCents} ${line?.oldestAt?.toISOString()}`);
      check("no try was made yet, and the list says so", line?.why === "No try is on record.", line?.why);
      check("no email was written, and he has no payout account", line?.notice === null && line.hasPayoutAccount === false);
    }

    console.log("\n2. What the last try and the email say");
    {
      const [tried] = await db.insert(schema.uncollectedTries).values({ hostId: tom, claimedAt: new Date(real.getTime() - 60 * MIN), uncollectedSince: new Date(real.getTime() - 193 * DAY), outcome: "nothing", reason: "Set up your payout account first.", endedAt: new Date(real.getTime() - 59 * MIN) }).returning({ id: schema.uncollectedTries.id });
      tryIds.push(tried.id);
      const last = (await db.select({ at: schema.user.hostLastActiveAt }).from(schema.user).where(eq(schema.user.id, tom)))[0].at!;
      await db.insert(schema.emailOutbox).values({ to: emailOf("tom"), subject: "We could not send you your earnings", body: "check", dedupeKey: `could-not-send:${tom}:${last.getTime()}` });
      let line = await lineOf(tom);
      check("a try that sent nothing: its reason is on the list", line?.why === "The last try sent nothing: Set up your payout account first.", line?.why);
      check("the email is on the list as written, with no report yet", line?.notice !== null && line?.notice?.sentAt === null && line?.notice?.report === "no report yet", JSON.stringify(line?.notice));
      await db.update(schema.emailOutbox).set({ status: "sent", sentAt: real, deliveredAt: real }).where(eq(schema.emailOutbox.to, emailOf("tom")));
      line = await lineOf(tom);
      check("once the sending service reports it delivered, the list says so", line?.notice?.report === "delivered" && line.notice.sentAt !== null, JSON.stringify(line?.notice));
      await db.update(schema.emailOutbox).set({ bouncedAt: real }).where(eq(schema.emailOutbox.to, emailOf("tom")));
      check("and when it came back, that", (await lineOf(tom))?.notice?.report === "bounced");
      await db.insert(schema.hostSettings).values({ userId: tom, stripeAccountId: `acct_check${RUN}` });
      check("a host who started a payout account is marked: Stripe holds an address for him", (await lineOf(tom))?.hasPayoutAccount === true);
    }

    console.log("\n3. Who else is on the list, and who is not");
    {
      const uma = await person("uma", true);
      await earned(uma, maria, 4000, 150);
      await silentFor(uma, 7);
      const quinn = await person("quinn", true);
      await earned(quinn, maria, 3000, 300);
      await silentFor(quinn, 7);
      await db.update(schema.user).set({ closedAt: real }).where(eq(schema.user.id, quinn));
      const dora = await person("dora", true);
      await earned(dora, maria, 2500, 400);
      await silentFor(dora, 7);
      await db.update(schema.user).set({ closedAt: real, deletedByOwnerAt: real }).where(eq(schema.user.id, dora));
      const jun = await person("jun", true);
      // (Her money: a payment made in her name says so itself, and keeps the account it was made for. The list goes
      // by that, not by where she lives today: plan 83, part 3, piece 3b.)
      const inHerName = await earned(jun, maria, 4000, 350);
      await db.update(schema.payments).set({ sellerCountry: "JP", sellerAccountId: `acct_check${RUN}jun` }).where(eq(schema.payments.id, inHerName));
      await silentFor(jun, 120);
      await db.update(schema.hostProfiles).set({ country: "JP" }).where(eq(schema.hostProfiles.userId, jun));
      const pete = await person("pete", true);
      await silentFor(pete, 120);
      const owen = await person("owen", true);
      const owed = await earned(owen, maria, 4000, 100);
      await silentFor(owen, 95);
      const [refund] = await db.insert(schema.refunds).values({ paymentId: owed, amountCents: 100, decidedBy: owen, decidedAs: "host", status: "done", finishedAt: real, debtLookedAt: real }).returning({ id: schema.refunds.id });
      await db.insert(schema.hostDebts).values({ refundId: refund.id, paymentId: owed, hostId: owen, stripeTransferId: `tr_check${randomUUID().replace(/-/g, "")}`, amountCents: 100, status: "told", toldAt: real });

      // A bank took Lena's only charge back for good (a lost dispute): that money is not at Connect any more.
      const lena = await person("lena", true);
      const taken = await earned(lena, maria, 4000, 500);
      await silentFor(lena, 120);
      await db.update(schema.payments).set({ disputeOpen: true }).where(eq(schema.payments.id, taken));
      await db.insert(schema.disputes).values({ id: `dp_check${RUN}lost`, paymentId: taken, hostId: lena, customerId: maria, amountCents: 4026, reason: "fraudulent", stage: "chargeback", status: "lost", openedAt: real, outcome: "lost", endedAt: real });
      // A bank's dispute over Nick's only charge is still open: the money is here, held back.
      const nick = await person("nick", true);
      const disputed = await earned(nick, maria, 4000, 50);
      await silentFor(nick, 120);
      await db.update(schema.payments).set({ disputeOpen: true }).where(eq(schema.payments.id, disputed));
      await db.insert(schema.disputes).values({ id: `dp_check${RUN}open`, paymentId: disputed, hostId: nick, customerId: maria, amountCents: 4026, reason: "fraudulent", stage: "chargeback", status: "needs_response", openedAt: real });

      const lines = await mine();
      const of = (id: string) => lines.find((line) => line.hostId === id);
      check("a bank took Lena's only charge back for good: she is not on it", of(lena) === undefined);
      check("a bank's dispute over Nick's charge is still open: he is on it, with $40.00 waiting and nothing ready", of(nick)?.waitingCents === 4000 && of(nick)?.readyCents === 0, `${of(nick)?.waitingCents} ${of(nick)?.readyCents}`);
      check("Uma signed in last week: she is not on it", of(uma) === undefined);
      check("Quinn's account was closed by the founder: he is on it, and it says who sends his money", of(quinn)?.account === "closed" && /founder's final collection/.test(of(quinn)?.why ?? ""), of(quinn)?.why);
      check("Dora deleted her account: she is on it as deleted", of(dora)?.account === "deleted", of(dora)?.account);
      check("Jun hosts from Japan, her money is in her own Stripe account: she is not on it", of(jun) === undefined);
      check("Pete is silent and has nothing waiting: he is not on it", of(pete) === undefined);
      check("Maria only books calls: she is not on it", of(maria) === undefined);
      check("Owen owes Connect money: he is on it, and it says the send waits for that", of(owen)?.account === "silent" && new RegExp(`^The host owes ${APP_NAME} money`).test(of(owen)?.why ?? ""), of(owen)?.why);
      check("the oldest money comes first: Dora, Quinn, Tom, Owen, Nick", lines.map((line) => line.hostId).join(" ") === [dora, quinn, tom, owen, nick].join(" "), lines.map((line) => line.name).join(" "));

      const rows = waitingEarningsCsv(lines, real).split("\r\n");
      check("the file has its two top lines and one line for each of the five", rows.length === 8 && rows[2].startsWith('"Dora"') && rows[6].startsWith('"Nick"'), rows.length);
      check("Tom's line in the file: $40.00, the reason, the email that came back, a payout account", rows[4].includes('"40.00","40.00"') && rows[4].includes("Set up your payout account first.") && rows[4].includes('"bounced","yes"'), rows[4]);
    }

    console.log("\n4. The list changes nothing");
    {
      const before = await db.select({ id: schema.user.id, at: schema.user.hostLastActiveAt }).from(schema.user).where(inArray(schema.user.id, ids));
      await mine();
      const after = await db.select({ id: schema.user.id, at: schema.user.hostLastActiveAt }).from(schema.user).where(inArray(schema.user.id, ids));
      const tries = await db.select({ id: schema.uncollectedTries.id }).from(schema.uncollectedTries).where(inArray(schema.uncollectedTries.hostId, ids));
      check("reading it moves nobody's last active date and writes no try", JSON.stringify(before.sort((a, b) => a.id.localeCompare(b.id))) === JSON.stringify(after.sort((a, b) => a.id.localeCompare(b.id))) && tries.length === 1, tries.length);
    }

    if (BASE) {
      console.log(`\n5. The founder's page and the download, in the app at ${BASE}`);
      type Jar = Map<string, string>;
      const send = async (path: string, options: { json?: unknown; jar?: Jar } = {}) => {
        const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin" };
        if (options.json !== undefined) headers["content-type"] = "application/json";
        if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
        const response = await fetch(`${BASE}${path}`, { method: options.json !== undefined ? "POST" : "GET", headers, body: options.json !== undefined ? JSON.stringify(options.json) : undefined, redirect: "manual" });
        for (const cookie of response.headers.getSetCookie()) {
          const [pair] = cookie.split(";");
          const at = pair.indexOf("=");
          if (pair.slice(at + 1)) options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
        }
        return { status: response.status, text: await response.text(), location: (response.headers.get("location") ?? "").replace(BASE, ""), type: response.headers.get("content-type") ?? "", disposition: response.headers.get("content-disposition") ?? "" };
      };
      const tomId = ids[1];
      // A payment Tom's bank sent back (plans/79, part 4): a line of its own on the same page. Pretended: a row.
      await db.insert(schema.payoutReturns).values({ hostId: tomId, stripePayoutId: `po_waitearn${RUN}`, amount: 1000, currency: "usd", failureCode: "no_account", seenAt: real });
      for (const path of ["/admin/waiting-earnings", "/admin/waiting-earnings/csv"]) {
        const reply = await send(path);
        check(`${path}: a visitor who is not signed in is sent to the sign-in page and sees no name`, reply.status >= 300 && reply.status < 400 && reply.location.startsWith("/login") && !reply.text.includes(emailOf("tom")), `${reply.status} ${reply.location}`);
      }
      const accounts = existsSync("test-accounts.local.md") ? readFileSync("test-accounts.local.md", "utf8").split("\n") : [];
      const secret = accounts.find((line) => line.startsWith("admin TOTP secret:"))?.replace("admin TOTP secret:", "").trim();
      const password = accounts.find((line) => line.includes("admin@test.local"))?.split("|").map((cell) => cell.trim())[3];
      if (!secret || !password) {
        console.log("   SKIPPED the founder's own view: the test admin's login is not set up (test-accounts.local.md, npx tsx scripts/secure-test-admin.ts).");
      } else {
        const jar: Jar = new Map();
        await send("/api/auth/sign-in/email", { json: { email: "admin@test.local", password }, jar });
        await send("/api/auth/two-factor/verify-totp", { json: { code: totpCode(secret), trustDevice: false }, jar });
        const page = await send("/admin/waiting-earnings", { jar });
        check("the founder's page opens and shows Tom with his $40.00 and the reason", page.status === 200 && page.text.includes(`data-waiting-host="${tomId}"`) && page.text.includes("$40.00") && page.text.includes("Set up your payout account first."), page.status);
        check("it does not show Uma, who signed in last week", !page.text.includes(emailOf("uma")));
        check("it also lists the payment Tom's bank sent back, with the amount and the bank's reason in plain words", page.text.includes(`data-came-back-host="${tomId}"`) && page.text.includes("$10.00") && page.text.includes("the bank could not find an account with these details"));
        check("it has the Download link", page.text.includes('href="/admin/waiting-earnings/csv"'));
        const file = await send("/admin/waiting-earnings/csv", { jar });
        check("the download is a file for a spreadsheet, with Tom's line", file.status === 200 && file.type.startsWith("text/csv") && new RegExp(`attachment; filename="${APP_NAME_IN_ADDRESSES}-waiting-earnings-\\d{4}-\\d{2}-\\d{2}\\.csv"`).test(file.disposition) && file.text.includes(emailOf("tom")) && !file.text.includes(emailOf("uma")), `${file.status} ${file.type}`);
        const admin = await send("/admin/payments", { jar });
        check("the Payments page links to the list", admin.status === 200 && admin.text.includes('href="/admin/waiting-earnings"'), admin.status);
      }
    }
  } finally {
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `waitearn-${RUN}-%`));
    if (tryIds.length > 0) await db.delete(schema.uncollectedTries).where(inArray(schema.uncollectedTries.id, tryIds));
    if (ids.length > 0) {
      await db.delete(schema.payoutReturns).where(inArray(schema.payoutReturns.hostId, ids));
      await db.delete(schema.hostDebts).where(inArray(schema.hostDebts.hostId, ids));
      await db.delete(schema.refunds).where(inArray(schema.refunds.decidedBy, ids));
    }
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
