import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The place a new card payment of a call is written for (./hold.ts, `paymentTermsOfCall`), after the host moved to
 * a country that cannot be paid in the call's money (plans/182-a-hosts-own-currency.md, part 11).
 *
 * Tom was a host in Sydney with a price in Australian dollars. Ana sent him a request for A$80.00. He moved to
 * London, where only US dollars can be paid, and another Stripe account is linked to him now; his Australian
 * account was kept. He says yes to Ana's request from London: its payment is written for Australia and the
 * Australian account, with Australia's fee terms for Australian dollars, exactly as before he moved.
 *
 * The database is stood in for: a read gives the rows kept for the table it asks, and the tables that were asked
 * are kept. Whether Stripe then holds such a payment through the old account is checked for real in section 13 of
 * scripts/own-currency-check.ts (Tom moves from Sydney to London).
 */
const world = vi.hoisted(() => ({ rows: new Map<unknown, unknown[]>(), asked: [] as unknown[] }));

vi.mock("@/db", async () => {
  const schema = (await vi.importActual("@/db/schema")) as typeof import("@/db/schema");
  /** Anything asked of the made-up database: every step gives the same thing back, and waiting for it gives the rows of the table it was asked. */
  const chain = (): unknown => {
    let table: unknown;
    const self: unknown = new Proxy(function () {}, {
      get(_target, name) {
        if (name === "then") {
          world.asked.push(table);
          const value = world.rows.get(table) ?? [];
          return (resolve: (value: unknown) => void) => resolve(value);
        }
        if (name === "from")
          return (asked: unknown) => {
            table = asked;
            return self;
          };
        return () => self;
      },
    });
    return self;
  };
  return { db: { select: () => chain() }, schema };
});
vi.mock("@/lib/membership/cards", () => ({ keepTypedCardForCall: async () => undefined }));
vi.mock("@/lib/safety/may-act", () => ({ mayStillAct: async () => true }));

import { db, schema } from "@/db";
import { NoPlaceForMoneyError, oldPlaceFor, paymentTermsOfCall } from "./hold";
import { MoneyError } from "./operations";
import { paymentTermsFor } from "./pay-way";
import { CALL_REFUSALS } from "./refusal-words";

const tx = db as unknown as Parameters<typeof paymentTermsOfCall>[0];
const at = (iso: string) => new Date(iso);

/** One kept earlier account, as `earlierAccountsOf` reads it from her moves. */
const kept = (country: string, accountId: string, until: string) => ({ id: `move-${accountId}`, country, accountId, until: at(until) });
const SYDNEY = kept("AU", "acct_sydney", "2026-12-20T00:00:00Z");

function stand(given: { call?: { currency: string } | null; place: { country: string | null; accountId: string | null } | null; earlier?: ReturnType<typeof kept>[] }) {
  world.rows.set(schema.calls, given.call === null ? [] : [{ hostId: "tom", currency: given.call?.currency ?? "aud" }]);
  world.rows.set(schema.user, given.place ? [{ ...given.place, payoutsReady: true }] : []);
  world.rows.set(schema.hostCountryChanges, given.earlier ?? []);
}
const IN_SYDNEY = { country: "AU", accountId: "acct_sydney" };
const IN_LONDON = { country: "GB", accountId: "acct_london" };

beforeEach(() => {
  world.rows.clear();
  world.asked.length = 0;
});

describe("a call in Australian dollars, written after Tom moved from Sydney to London", () => {
  it("is written for Australia, his Australian account and Australia's fee terms for Australian dollars: all three of one place", async () => {
    stand({ place: IN_LONDON, earlier: [SYDNEY] });
    expect(await paymentTermsOfCall(tx, "call-1")).toEqual({ sellerCountry: "AU", sellerAccountId: "acct_sydney", feePercentBps: 365, feeFixedCents: 30, feeForeignCardBps: 185, feeNearCardBps: null, currency: "aud" });
  });

  it("is to the letter what the same call was written with before he moved", async () => {
    stand({ place: IN_SYDNEY });
    const before = await paymentTermsOfCall(tx, "call-1");
    stand({ place: IN_LONDON, earlier: [SYDNEY] });
    expect(await paymentTermsOfCall(tx, "call-1")).toEqual(before);
    expect(before).toEqual({ ...paymentTermsFor("AU", "aud"), sellerAccountId: "acct_sydney", currency: "aud" });
  });

  it("never mixes two places: not London's account, and not the terms of a payment Connect makes itself", async () => {
    stand({ place: IN_LONDON, earlier: [SYDNEY] });
    const terms = await paymentTermsOfCall(tx, "call-1");
    expect(terms.sellerAccountId).not.toBe("acct_london");
    expect(terms.sellerCountry).not.toBeNull();
    expect(terms).not.toMatchObject(paymentTermsFor("GB", "usd"));
  });

  it("takes the newest kept account whose country can be paid in that money, whatever he did since", async () => {
    // He went back to Sydney once (a new account each time), and on from London to Berlin: the London account is kept too.
    const earlier = [kept("GB", "acct_london", "2027-03-01T00:00:00Z"), kept("AU", "acct_sydney_2", "2027-02-01T00:00:00Z"), kept("AU", "acct_sydney", "2026-12-20T00:00:00Z")];
    stand({ place: { country: "DE", accountId: "acct_berlin" }, earlier: [earlier[2], earlier[0], earlier[1]] });
    expect(await paymentTermsOfCall(tx, "call-1")).toMatchObject({ sellerCountry: "AU", sellerAccountId: "acct_sydney_2", currency: "aud" });
  });

  it("with no kept account in Australia is refused in a sentence, never an error, and never written for another place", async () => {
    for (const earlier of [[], [kept("GB", "acct_old_london", "2026-06-01T00:00:00Z")]]) {
      stand({ place: IN_LONDON, earlier });
      const refused = await paymentTermsOfCall(tx, "call-1").then(
        () => null,
        (error: unknown) => error,
      );
      expect(refused).toBeInstanceOf(NoPlaceForMoneyError);
      expect((refused as MoneyError).sentence).toBe(CALL_REFUSALS.noLongerPaid);
    }
  });

  it("and for a host with no page at all it is refused the same way", async () => {
    stand({ place: null });
    await expect(paymentTermsOfCall(tx, "call-1")).rejects.toBeInstanceOf(NoPlaceForMoneyError);
  });
});

describe("everything else is written for where she is today, as it always was", () => {
  it("an Australian-dollar call while Tom lives in Sydney: his linked account, and his moves are not read", async () => {
    stand({ place: IN_SYDNEY, earlier: [kept("AU", "acct_older", "2026-01-01T00:00:00Z")] });
    expect(await paymentTermsOfCall(tx, "call-1")).toEqual({ ...paymentTermsFor("AU", "aud"), sellerAccountId: "acct_sydney", currency: "aud" });
    expect(world.asked).not.toContain(schema.hostCountryChanges);
  });

  it("a US dollar call after the move: London's own terms, never the account he left", async () => {
    stand({ call: { currency: "usd" }, place: IN_LONDON, earlier: [SYDNEY] });
    // (London is paid in the host's own name since plans/189: the payment is made into his London account.)
    expect(await paymentTermsOfCall(tx, "call-1")).toEqual({ ...paymentTermsFor("GB", "usd"), sellerAccountId: IN_LONDON.accountId, currency: "usd" });
    expect(world.asked).not.toContain(schema.hostCountryChanges);
  });

  it("a US dollar call for a host in Australia, and for a host with no page", async () => {
    stand({ call: { currency: "usd" }, place: IN_SYDNEY });
    expect(await paymentTermsOfCall(tx, "call-1")).toEqual({ ...paymentTermsFor("AU", "usd"), sellerAccountId: "acct_sydney", currency: "usd" });
    stand({ call: { currency: "usd" }, place: null });
    expect(await paymentTermsOfCall(tx, "call-1")).toEqual({ ...paymentTermsFor("US", "usd"), sellerAccountId: null, currency: "usd" });
  });

  it("a call that is not there is still an error: no payment is written for it", async () => {
    stand({ call: null, place: IN_LONDON, earlier: [SYDNEY] });
    const error = await paymentTermsOfCall(tx, "call-1").then(
      () => null,
      (thrown: unknown) => thrown,
    );
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(MoneyError);
  });
});

describe("the old place for a money", () => {
  it("is the first of her kept accounts, the newest first, whose country can be paid in it", () => {
    const london = { country: "GB", accountId: "acct_london" };
    const sydney = { country: "AU", accountId: "acct_sydney" };
    const older = { country: "AU", accountId: "acct_older" };
    expect(oldPlaceFor([london, sydney, older], "aud")).toBe(sydney);
    expect(oldPlaceFor([london], "aud")).toBeNull();
    expect(oldPlaceFor([], "aud")).toBeNull();
  });
});
