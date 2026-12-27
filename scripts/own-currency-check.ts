/**
 * A check of plans/182-a-hosts-own-currency.md against a real database, grown with each part of the plan.
 *
 * Part 2: every new price and promise is in US dollars unless it says otherwise, and a line of the money record
 * is in the money of its owner: an Australian-dollar payment, member month or tip never writes a US-dollar line.
 *
 * Everything is written inside one piece of work that is undone at the end: nothing is left in the database.
 * Still, it only runs against a database made for checking (a name ending in "_check").
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/own-currency-check.ts
 */
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import { requireLocalDatabase } from "./local-only";

config({ path: ".env.local", quiet: true });

const RUN = Date.now().toString(36);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const TERMS_VERSION = "check";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
  if (!ok) failures++;
}

/** Thrown at the end of the work, so that the database undoes all of it. */
class Undo extends Error {}

async function main() {
  requireLocalDatabase();
  const address = new URL(process.env.DATABASE_URL ?? "");
  const database = address.pathname.replace(/^\//, "");
  // (The database driver lets "?database=" in the address win over the name in it, so an address that carries one is refused.)
  if (!database.endsWith("_check") || address.searchParams.has("database")) throw new Error(`This script only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const { db, schema } = await import("../src/db");
  const { eq, sql } = await import("drizzle-orm");
  const { addLedgerEntry } = await import("../src/lib/payments/operations");
  const now = new Date();

  await db
    .transaction(async (tx) => {
      // Asked of the database itself, before the first write: the name it answers to, not the one in the address.
      const [{ name: connected }] = (await tx.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
      if (!String(connected).endsWith("_check")) throw new Error(`Connected to "${connected}", which is not a database made for checking.`);

      console.log("\n0. Every new column is there, and fills in US dollars by itself (part 2)");
      const NEW_COLUMNS = ["host_profiles.price_currency", "host_price_changes.currency", "bookings.currency", "calls.currency", "call_extensions.currency", "membership_offers.currency", "membership_agreements.currency", "membership_months.currency", "contributions.currency", "contribution_agreements.currency", "contribution_payments.currency", "owed_by_hand.currency"];
      const columns = (await tx.execute(sql`select table_name || '.' || column_name as name, column_default as fills, is_nullable as empty_allowed, data_type as kind from information_schema.columns where table_schema = 'public' and column_name in ('currency', 'price_currency')`)) as unknown as { name: string; fills: string | null; empty_allowed: string; kind: string }[];
      for (const name of NEW_COLUMNS) {
        const found = columns.find((column) => column.name === name);
        check(name, found?.fills === "'usd'::text" && found.empty_allowed === "NO" && found.kind === "text", found ?? "missing");
      }

      const person = async (name: string) => {
        const id = `occ-${RUN}-${name}`;
        await tx.insert(schema.user).values({ id, name, email: `${id}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "Australia/Sydney" });
        return id;
      };
      const tom = await person("tom");
      const mia = await person("mia");

      console.log("\n1. What is new is in US dollars unless it says otherwise (part 2)");
      const [profile] = await tx.insert(schema.hostProfiles).values({ userId: tom, handle: `occ${RUN}`, handleKey: `occ${RUN}`, displayName: "Tom", pricePer15Cents: 4000, status: "approved", usConfirmedAt: now }).returning();
      check("a host's price", profile.priceCurrency === "usd", profile.priceCurrency);
      const startsAt = new Date(now.getTime() - DAY);
      const endsAt = new Date(startsAt.getTime() + 30 * MIN);
      const call = async (currency?: string) => {
        const [made] = await tx.insert(schema.calls).values({ hostId: tom, customerId: mia, startsAt, endsAt, roomName: `occ-${randomUUID()}`, closedAt: endsAt, pricePer15Cents: 4000, ...(currency ? { currency } : {}) }).returning();
        return made;
      };
      const payment = async (callId: string, currency?: string) => {
        const [made] = await tx
          .insert(schema.payments)
          .values({ callId, coversFrom: startsAt, coversUntil: endsAt, pricePer15Cents: 4000, bookedCents: 8000, feePercentBps: 365, feeFixedCents: 30, feeForeignCardBps: 185, status: "charged", chargedCents: 8000, chargedAt: endsAt, ...(currency ? { currency } : {}) })
          .returning();
        return made;
      };
      const usCall = await call();
      const usPayment = await payment(usCall.id);
      check("a call and its payment", usCall.currency === "usd" && usPayment.currency === "usd", `${usCall.currency} ${usPayment.currency}`);

      console.log("\n2. A line of the money record is in its owner's money (part 2)");
      const linesOf = async (where: Parameters<typeof eq>[0], id: string) => (await tx.select().from(schema.ledgerEntries).where(eq(where, id))).map((line) => `${line.kind} ${line.amountCents} ${line.currency}`);
      await addLedgerEntry(tx, { paymentId: usPayment.id, kind: "customer_charge", amountCents: 8000 });
      check("a US-dollar payment's line is in US dollars, as before", (await linesOf(schema.ledgerEntries.paymentId, usPayment.id)).join() === "customer_charge 8000 usd", await linesOf(schema.ledgerEntries.paymentId, usPayment.id));

      const auCall = await call("aud");
      const auPayment = await payment(auCall.id, "aud");
      await addLedgerEntry(tx, { paymentId: auPayment.id, kind: "customer_charge", amountCents: 8000 });
      await addLedgerEntry(tx, { paymentId: auPayment.id, kind: "platform_fee", amountCents: -322 });
      await addLedgerEntry(tx, { paymentId: auPayment.id, kind: "host_share", amountCents: -7678 });
      const auLines = await linesOf(schema.ledgerEntries.paymentId, auPayment.id);
      check("an Australian-dollar payment writes no US-dollar line: all three are in Australian dollars", auLines.length === 3 && auLines.every((line) => line.endsWith(" aud")), auLines);

      const [membership] = await tx.insert(schema.memberships).values({ hostId: tom, customerId: mia, status: "active", period: 1, since: startsAt }).returning({ id: schema.memberships.id });
      const [agreement] = await tx.insert(schema.membershipAgreements).values({ membershipId: membership.id, requestId: randomUUID(), kind: "joined", offerVersion: 1, pricePer15Cents: 2000, minutes: 30, firstMonthNumber: 1, at: startsAt, currency: "aud" }).returning();
      const [month] = await tx
        .insert(schema.membershipMonths)
        .values({ membershipId: membership.id, period: 1, number: 1, agreementId: agreement.id, originKey: `occ-${RUN}-month`, pricePer15Cents: 2000, includedMinutes: 30, totalCents: 4000, currency: "aud", feePercentBps: 365, feeFixedCents: 30, feeForeignCardBps: 185, status: "running", freeCents: 4000, startsAt, endsAt: new Date(startsAt.getTime() + 30 * DAY) } as typeof schema.membershipMonths.$inferInsert)
        .returning();
      await addLedgerEntry(tx, { monthId: month.id, kind: "customer_charge", amountCents: 4000 });
      check("a member month in Australian dollars: its line too", (await linesOf(schema.ledgerEntries.monthId, month.id)).join() === "customer_charge 4000 aud", await linesOf(schema.ledgerEntries.monthId, month.id));

      const [tip] = await tx.insert(schema.contributions).values({ hostId: tom, contributorId: mia, kind: "tip", amountCents: 1000, tipCents: 953, currency: "aud", requestKey: randomUUID(), callId: auCall.id } as typeof schema.contributions.$inferInsert).returning();
      const [tipPayment] = await tx.insert(schema.contributionPayments).values({ contributionId: tip.id, number: 1, originKey: `occ-${RUN}-tip`, amountCents: 1000, currency: "aud", feePercentBps: 165, feeFixedCents: 30, feeForeignCardBps: 185 }).returning();
      await addLedgerEntry(tx, { contributionPaymentId: tipPayment.id, kind: "customer_charge", amountCents: 1000 });
      check("a tip in Australian dollars: its line too", (await linesOf(schema.ledgerEntries.contributionPaymentId, tipPayment.id)).join() === "customer_charge 1000 aud", await linesOf(schema.ledgerEntries.contributionPaymentId, tipPayment.id));

      // A line whose owner does not exist finds no money to take: the database refuses it for the missing money
      // (its code 23502, on the column "currency"), before it even looks whether the owner exists.
      for (const [what, owner] of [["payment", { paymentId: randomUUID() }], ["member month", { monthId: randomUUID() }], ["tip", { contributionPaymentId: randomUUID() }]] as const) {
        let refused: { code?: string; column?: string; message?: string } = {};
        try {
          // (Tried in a piece of its own, so that the refusal does not end the whole work.)
          await tx.transaction(async (inner) => addLedgerEntry(inner, { ...owner, kind: "customer_charge", amountCents: 100 }));
        } catch (error) {
          const cause = (error as { cause?: { code?: string; column_name?: string; message?: string } }).cause ?? (error as { code?: string; column_name?: string; message?: string });
          refused = { code: cause.code, column: cause.column_name, message: cause.message };
        }
        check(`a line for a ${what} that does not exist is refused for its missing money, not written in US dollars`, refused.code === "23502" && refused.column === "currency", refused);
      }

      throw new Undo();
    })
    .catch((error) => {
      if (!(error instanceof Undo)) throw error;
    });

  const left = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, `occ-${RUN}-tom`));
  check("nothing of this check is left in the database", left.length === 0);

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
