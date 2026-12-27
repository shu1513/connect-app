import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";

// The line as it is handed to the database. That the database then writes the owner's money is tried against a
// real one by scripts/own-currency-check.ts.
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));

import { addLedgerEntry, type Tx } from "./operations";

/** What one call of addLedgerEntry hands to the database, or nothing when it writes no line. */
async function written(entry: Parameters<typeof addLedgerEntry>[1]): Promise<Record<string, unknown> | null> {
  let values: Record<string, unknown> | null = null;
  const tx = { insert: () => ({ values: async (given: Record<string, unknown>) => void (values = given) }) } as unknown as Tx;
  await addLedgerEntry(tx, entry);
  return values;
}

const said = (value: unknown) => {
  const { sql, params } = new PgDialect().sqlToQuery(value as SQL);
  return { sql, params };
};

describe("a line of the money record is in its owner's money (plans/182, part 2)", () => {
  it("a payment's line reads the payment's own currency, in the same write", async () => {
    const line = await written({ paymentId: "pay-1", kind: "customer_charge", amountCents: 8000 });
    expect(line).toMatchObject({ paymentId: "pay-1", kind: "customer_charge", amountCents: 8000 });
    expect(said(line?.currency)).toEqual({ sql: '(select "payments"."currency" from "payments" where "payments"."id" = $1)', params: ["pay-1"] });
  });

  it("a member month's line reads the month's", async () => {
    const line = await written({ monthId: "month-1", kind: "customer_charge", amountCents: 4000 });
    expect(said(line?.currency)).toEqual({ sql: '(select "membership_months"."currency" from "membership_months" where "membership_months"."id" = $1)', params: ["month-1"] });
  });

  it("a tip's or contribution's line reads its payment's", async () => {
    const line = await written({ contributionPaymentId: "tip-1", kind: "customer_charge", amountCents: 1000 });
    expect(said(line?.currency)).toEqual({ sql: '(select "contribution_payments"."currency" from "contribution_payments" where "contribution_payments"."id" = $1)', params: ["tip-1"] });
  });

  it("no line is ever written without a money of its owner: the database's own 'usd' is never left to fill it in", async () => {
    for (const entry of [{ paymentId: "p" }, { monthId: "m" }, { contributionPaymentId: "c" }]) {
      const line = await written({ ...entry, kind: "host_share", amountCents: -1 });
      expect(line?.currency, JSON.stringify(entry)).toBeDefined();
    }
  });

  it("a line of nothing is not written, as before", async () => {
    expect(await written({ paymentId: "pay-1", kind: "platform_fee", amountCents: 0 })).toBeNull();
  });
});
