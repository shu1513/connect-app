import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A membership from before the money of its host's price changed (plans/182-a-hosts-own-currency.md, part 11).
 *
 * Tom was a host in Sydney. His membership was in Australian dollars, and Mia agreed to A$20.00 per 15 minutes
 * (2000) for 2 hours a month. Tom moved to London, where only US dollars can be paid: the move switched his
 * membership off, and he now offers US$15.00 (1500). Her 2000 and his 1500 are amounts in two moneys. Here: the
 * steps that would have set them side by side, each on a stood-in database. Mia is never renewed, her renewal is
 * never switched back on, and she is offered neither more time nor less.
 *
 * The database is stood in for: a read gives the next rows kept for the table it asks (`next`), or the rows that
 * table always gives (`always`); every write is kept. What is checked for real, on a database, is in
 * scripts/own-currency-check.ts and scripts/membership-check.ts. Not tried here, because they read too much to
 * stand in for: `saveOffer` (the lowering is tried as its plain rule in ./rules.test.ts), `resume` (its terms are
 * tried there too) and the two pages.
 */
type Row = Record<string, unknown>;
const world = vi.hoisted(() => ({
  next: new Map<unknown, unknown[][]>(),
  always: new Map<unknown, unknown[]>(),
  updates: [] as Array<{ table: unknown; set: Record<string, unknown> }>,
  played: {} as Record<string, ReturnType<typeof vi.fn>>,
}));
const play = vi.hoisted(() => (name: string) => (...given: unknown[]) => world.played[name](...given));

vi.mock("server-only", () => ({}));
vi.mock("@/db", async () => {
  const schema = (await vi.importActual("@/db/schema")) as typeof import("@/db/schema");
  const rowsOf = (table: unknown): unknown[] => world.next.get(table)?.shift() ?? world.always.get(table) ?? [];
  /** Anything asked of the made-up database: every step gives the same thing back, and waiting for it gives the rows of the table it was asked. */
  const chain = (result: (table: unknown) => unknown, first?: unknown): unknown => {
    let table = first;
    const self: unknown = new Proxy(function () {}, {
      get(_target, name) {
        if (name === "then") {
          const value = result(table);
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
  const writer = {
    select: () => chain(rowsOf),
    update: (table: unknown) => ({
      set: (set: Record<string, unknown>) => {
        world.updates.push({ table, set });
        return chain(() => []);
      },
    }),
    execute: async () => [],
  };
  return { db: { ...writer, transaction: (step: (tx: typeof writer) => unknown) => step(writer) }, schema };
});
vi.mock("@/lib/safety/switches", () => ({ membershipsOnFor: async () => true }));
vi.mock("@/lib/safety/identity", () => ({ identityState: async () => ({ passed: true }) }));
vi.mock("@/lib/safety/block-cost", () => ({ cancelsAsOwn: async () => false }));
vi.mock("@/lib/disputes/owed-by-hand", () => ({ reopenForStoppedPayBacks: async () => undefined }));
vi.mock("@/lib/disputes/paying", () => ({ whyNoNewPayment: async () => null }));
vi.mock("@/lib/payments/cancel", () => ({ cancelCall: async () => undefined }));
vi.mock("@/lib/payments/own", () => ({ ownPaymentOf: async () => null }));
// The steps beside the ones tried: each is played, and what it was handed is looked at.
vi.mock("./charge", () => ({ abandonMonth: play("abandonMonth"), giveUpInStep: play("giveUpInStep"), letHoldGo: play("letHoldGo"), writeDownMonth: play("writeDownMonth"), tryHold: play("tryHold") }));
vi.mock("./emails", () => ({
  ACCOUNT_PAUSE: "account",
  queueLessTimeOfferEmail: play("email"),
  queueLessTimeOutcomeEmail: play("email"),
  queueMoreTimeAcceptedEmail: play("email"),
  queueMoreTimeOfferEmail: play("email"),
  queueMoreTimeOutcomeEmail: play("email"),
  queueRenewalBackEmail: play("email"),
  queueRenewalStoppedEmail: play("email"),
  queueLowerPriceEmail: play("email"),
  queueOfferOffEmail: play("queueOfferOffEmail"),
}));
vi.mock("./fourteen-days", () => ({ requestOnRecord: () => null }));
vi.mock("./join", () => ({ endInvitation: play("endInvitation"), lockPeople: async () => new Map(), mustBeFreeToAgree: async () => undefined, mustBeOpen: play("mustBeOpen"), stoppedRefusal: (text: string) => new Error(text) }));
vi.mock("./months", () => ({ closeAtEnd: async (_tx: unknown, month: unknown) => month, finishIfSettled: async () => undefined, owePayBack: async () => undefined, setDispute: async () => undefined }));
vi.mock("./room", () => ({ fitsMoreTime: async () => true, wouldKeepPlace: async () => true, keepsPlace: async () => true, hostMinutes: async () => 10_000 }));
vi.mock("./state", () => ({ endMembership: play("endMembership"), pauseMembership: play("pauseMembership") }));

import { db, schema } from "@/db";
import { closeMonth } from "./close";
import { offerLessTime, offerMoreTime, undoStop } from "./ending";
import { agreedInOtherMoney } from "./locks";
import { switchOffForMoneyChange } from "./offers";
import { MEMBERSHIP_REFUSALS as NO } from "./refusal-words";
import { MembershipError } from "./rules";

const tx = db as unknown as Parameters<typeof switchOffForMoneyChange>[0];
const NOW = new Date("2026-12-27T12:00:00Z");
const ENDS = new Date("2027-01-10T09:00:00Z");
const STOPPED = new Date("2026-12-20T08:00:00Z");

/** Mia's membership with Tom as the move left it: her month runs, and its renewal was stopped when his membership was switched off. */
const MIA: Row = {
  id: "m_mia", hostId: "tom", customerId: "mia", status: "active", period: 1, since: new Date("2026-11-10T09:00:00Z"), currentMonthId: "mo_mia", agreementId: "ag_aud",
  ownPricePer15Cents: 2000, ownMinutes: 120, memberStoppedAt: null, hostStoppedAt: null, offerStoppedAt: STOPPED, pausedReason: null, pausedAt: null, endedAt: null,
  offerId: null, offerMonthId: null, offeredMinutes: null, moreOfferId: null, moreOfferMonthId: null, moreOfferMinutes: null,
};
/** The month she paid for in Australian dollars. (`hostId` is what the look that finds a month's host reads beside it.) */
const MONTH: Row = { id: "mo_mia", membershipId: "m_mia", hostId: "tom", period: 1, status: "running", endsAt: ENDS, totalCents: 16000, pricePer15Cents: 2000, currency: "aud", freeCents: 16000, problem: null, dispute: "none" };
/** Tom's membership as he saved it in London. */
const USD_OFFER = { hostId: "tom", on: true, pricePer15Cents: 1500, currency: "usd", includedMinutes: 60, version: 5 };
const AUD_OFFER = { hostId: "tom", on: true, pricePer15Cents: 2000, currency: "aud", includedMinutes: 120, version: 4 };

function stand(given: { membership?: Row; month?: Row; agreedIn?: string; offer?: Row | null; country?: string; priceCurrency?: string }) {
  world.always.set(schema.memberships, [{ ...MIA, ...given.membership }]);
  world.always.set(schema.membershipMonths, [{ ...MONTH, ...given.month }]);
  world.always.set(schema.membershipAgreements, [{ currency: given.agreedIn ?? "aud" }]);
  const offer = given.offer === undefined ? USD_OFFER : given.offer;
  world.always.set(schema.membershipOffers, offer ? [offer] : []);
  world.always.set(schema.hostProfiles, [{ callsPausedAt: null, status: "approved", country: given.country ?? "GB", priceCurrency: given.priceCurrency ?? "usd" }]);
  world.played.mustBeOpen.mockResolvedValue(offer);
}

/** The refusal a step ended with, or null when it went through. */
async function refusalOf(step: Promise<unknown>): Promise<string | null> {
  return step.then(
    () => null,
    (error: unknown) => {
      if (!(error instanceof MembershipError)) throw error;
      return error.sentence;
    },
  );
}

beforeEach(() => {
  world.next.clear();
  world.always.clear();
  world.updates.length = 0;
  for (const name of ["abandonMonth", "giveUpInStep", "letHoldGo", "writeDownMonth", "tryHold", "email", "queueOfferOffEmail", "endInvitation", "mustBeOpen", "endMembership", "pauseMembership"]) world.played[name] = vi.fn().mockResolvedValue(undefined);
  world.played.giveUpInStep.mockResolvedValue(true);
  world.played.writeDownMonth.mockResolvedValue({ id: "mo_next" });
});

describe("whether a member agreed in another money than the membership of today", () => {
  const mia = { agreementId: "ag_aud", hostId: "tom" };
  it("Mia, while Tom's membership is on in US dollars: yes", async () => {
    stand({});
    expect(await agreedInOtherMoney(db, mia)).toBe(true);
  });
  it("Mia, while his old membership is off and still says Australian dollars: yes, by the money of his price", async () => {
    stand({ offer: { ...AUD_OFFER, on: false }, priceCurrency: "usd" });
    expect(await agreedInOtherMoney(db, mia)).toBe(true);
    stand({ offer: null, priceCurrency: "usd" });
    expect(await agreedInOtherMoney(db, mia)).toBe(true);
  });
  it("Mia, while Tom still lived in Sydney: no, on or off", async () => {
    stand({ offer: AUD_OFFER, priceCurrency: "aud", country: "AU" });
    expect(await agreedInOtherMoney(db, mia)).toBe(false);
    stand({ offer: { ...AUD_OFFER, on: false }, priceCurrency: "aud", country: "AU" });
    expect(await agreedInOtherMoney(db, mia)).toBe(false);
  });
  it("a member who agreed again in US dollars: no", async () => {
    stand({ agreedIn: "usd" });
    expect(await agreedInOtherMoney(db, mia)).toBe(false);
  });
  it("a membership with nothing agreed yet: no, and nothing is read", async () => {
    expect(await agreedInOtherMoney(db, { agreementId: null, hostId: "tom" })).toBe(false);
  });
});

describe('"Keep my membership" and the host\'s "Undo" promise no renewal across two moneys', () => {
  it("Mia cannot keep hers once Tom offers US dollars: refused as while he offers none, and nothing is written", async () => {
    stand({});
    expect(await refusalOf(undoStop({ membershipId: "m_mia", by: "member", actorId: "mia", shownCents: 16000, now: NOW }))).toBe(NO.hostNotOffering);
    expect(world.updates).toEqual([]);
    expect(world.played.email).not.toHaveBeenCalled();
  });
  it("also when the button showed an amount that would cover his new price read as cents", async () => {
    stand({});
    // 1500 × 120 / 15 = 12000: under the month she paid, so nothing else would have stopped it.
    expect(await refusalOf(undoStop({ membershipId: "m_mia", by: "member", actorId: "mia", shownCents: 12000, now: NOW }))).toBe(NO.hostNotOffering);
    expect(await refusalOf(undoStop({ membershipId: "m_mia", by: "member", actorId: "mia", now: NOW }))).toBe(NO.hostNotOffering);
    expect(world.updates).toEqual([]);
  });
  it("Tom cannot undo his own pause of her either", async () => {
    stand({ membership: { offerStoppedAt: null, hostStoppedAt: STOPPED } });
    expect(await refusalOf(undoStop({ membershipId: "m_mia", by: "host", actorId: "tom", now: NOW }))).toBe(NO.renewalNotBack);
    expect(world.updates).toEqual([]);
  });
  it("in one money both go through as always", async () => {
    stand({ offer: AUD_OFFER, country: "AU", priceCurrency: "aud" });
    expect(await refusalOf(undoStop({ membershipId: "m_mia", by: "member", actorId: "mia", shownCents: 16000, now: NOW }))).toBeNull();
    expect(world.updates).toEqual([{ table: schema.memberships, set: { memberStoppedAt: null, offerStoppedAt: null, updatedAt: NOW } }]);
    world.updates.length = 0;
    stand({ offer: AUD_OFFER, country: "AU", priceCurrency: "aud", membership: { offerStoppedAt: null, hostStoppedAt: STOPPED } });
    expect(await refusalOf(undoStop({ membershipId: "m_mia", by: "host", actorId: "tom", now: NOW }))).toBeNull();
    expect(world.updates).toHaveLength(1);
  });
});

describe("more time and less time are offered only in one money", () => {
  // (As the move leaves her, the stopped renewal refuses both already. Here she stands with no stop: the money alone must refuse.)
  const noStop = { offerStoppedAt: null };
  it("Tom cannot offer Mia more time: her A$20.00 is never set beside his US$15.00", async () => {
    stand({ membership: noStop });
    expect(await refusalOf(offerMoreTime({ membershipId: "m_mia", hostId: "tom", minutes: 180, now: NOW }))).toBe(NO.moreNotNow);
    expect(world.updates).toEqual([]);
    expect(world.played.email).not.toHaveBeenCalled();
  });
  it("nor less time", async () => {
    stand({ membership: noStop });
    expect(await refusalOf(offerLessTime({ membershipId: "m_mia", hostId: "tom", minutes: 90, now: NOW }))).toBe(NO.lessNotNow);
    expect(world.updates).toEqual([]);
    expect(world.played.email).not.toHaveBeenCalled();
  });
  it("in one money more time is offered as always, at the lower of the two prices", async () => {
    stand({ membership: noStop, offer: { ...AUD_OFFER, pricePer15Cents: 1800 }, country: "AU", priceCurrency: "aud" });
    expect(await refusalOf(offerMoreTime({ membershipId: "m_mia", hostId: "tom", minutes: 180, now: NOW }))).toBeNull();
    expect(world.updates).toHaveLength(1);
    expect(world.updates[0].set).toMatchObject({ moreOfferMonthId: "mo_mia", moreOfferMinutes: 180 });
    expect(world.played.email.mock.calls[0][2]).toMatchObject({ offeredMinutes: 180, pricePer15Cents: 1800, currency: "aud" });
  });
});

describe("the end of Mia's month: no month is written in another money, or for a place that cannot be paid in it", () => {
  const over = { endsAt: new Date("2026-12-27T09:00:00Z") };
  const paused = () => world.played.pauseMembership.mock.calls.map((call) => call[2]);

  it("as the move left her (the renewal stopped): paused, and nothing is charged", async () => {
    stand({ month: over });
    await closeMonth("mo_mia", NOW);
    expect(paused()).toEqual(["offer_off"]);
    expect(world.played.writeDownMonth).not.toHaveBeenCalled();
    expect(world.played.tryHold).not.toHaveBeenCalled();
  });
  it("with no stop at all, and Tom's membership on in US dollars: still paused, never renewed at 1500", async () => {
    stand({ month: over, membership: { offerStoppedAt: null } });
    await closeMonth("mo_mia", NOW);
    expect(paused()).toEqual(["offer_off"]);
    expect(world.played.writeDownMonth).not.toHaveBeenCalled();
  });
  it("a membership still on in Australian dollars for a host in London: paused, where it stopped with an error before", async () => {
    stand({ month: over, membership: { offerStoppedAt: null }, offer: AUD_OFFER, country: "GB" });
    await closeMonth("mo_mia", NOW);
    expect(paused()).toEqual(["offer_off"]);
    expect(world.played.writeDownMonth).not.toHaveBeenCalled();
  });
  it("while Tom lives in Sydney she is renewed as always: her time, at the lower of the two prices, under what she agreed to", async () => {
    stand({ month: over, membership: { offerStoppedAt: null }, offer: { ...AUD_OFFER, pricePer15Cents: 1800 }, country: "AU", priceCurrency: "aud" });
    await closeMonth("mo_mia", NOW);
    expect(paused()).toEqual([]);
    expect(world.played.writeDownMonth).toHaveBeenCalledTimes(1);
    expect(world.played.writeDownMonth.mock.calls[0][2]).toEqual({ originKey: "renewal:mo_mia", pricePer15Cents: 1800, includedMinutes: 120, agreementId: "ag_aud", tryNow: true });
    expect(world.played.tryHold).toHaveBeenCalledWith("mo_next", NOW);
  });
  it("and a member who agreed again in US dollars is renewed in London", async () => {
    stand({ month: { ...over, currency: "usd", pricePer15Cents: 1500 }, membership: { offerStoppedAt: null, ownPricePer15Cents: 1500, ownMinutes: 60, agreementId: "ag_usd" }, agreedIn: "usd" });
    await closeMonth("mo_mia", NOW);
    expect(paused()).toEqual([]);
    expect(world.played.writeDownMonth.mock.calls[0][2]).toMatchObject({ pricePer15Cents: 1500, includedMinutes: 60, agreementId: "ag_usd" });
  });
});

describe("the move switches Tom's membership off, as his own switch does", () => {
  const invited = { ...MIA, id: "m_a", status: "invited", currentMonthId: null, offerStoppedAt: null };
  const joining = { ...MIA, id: "m_b", status: "joining", currentMonthId: "mo_b", offerStoppedAt: null };
  const unpaid = { ...MIA, id: "m_c", status: "unpaid", currentMonthId: "mo_c", offerStoppedAt: null };
  const mia = { ...MIA, id: "m_d", currentMonthId: "mo_d", offerStoppedAt: null };

  it("nothing happens for a host with no membership, or with one that is off", async () => {
    world.always.set(schema.membershipOffers, []);
    await switchOffForMoneyChange(tx, "tom", NOW);
    world.always.set(schema.membershipOffers, [{ ...AUD_OFFER, on: false }]);
    await switchOffForMoneyChange(tx, "tom", NOW);
    expect(world.updates).toEqual([]);
    for (const name of ["giveUpInStep", "endInvitation", "queueOfferOffEmail", "letHoldGo"]) expect(world.played[name], name).not.toHaveBeenCalled();
  });

  it("only the switch moves on his offer: its price, its money, its time and its version stay", async () => {
    world.always.set(schema.membershipOffers, [AUD_OFFER]);
    world.next.set(schema.memberships, [[]]);
    await switchOffForMoneyChange(tx, "tom", NOW);
    expect(world.updates).toEqual([{ table: schema.membershipOffers, set: { on: false, updatedAt: NOW } }]);
  });

  it("an invitation is taken back, a joining at its card step undone, an open payment given up, and Mia keeps her month with its renewal stopped and is told", async () => {
    world.always.set(schema.membershipOffers, [AUD_OFFER]);
    // In the order the step reads: who is touched; each of them locked; then, member by member, the month and (after an undone joining) the membership again.
    world.next.set(schema.memberships, [[{ id: "m_a" }, { id: "m_b" }, { id: "m_c" }, { id: "m_d" }], [invited], [joining], [unpaid], [mia], [{ ...joining, status: "invited", currentMonthId: null }]]);
    world.next.set(schema.membershipMonths, [[{ id: "mo_b", status: "to_pay", endsAt: null }], [{ id: "mo_c", status: "to_pay", endsAt: null }], [{ id: "mo_d", status: "running", endsAt: ENDS }]]);
    await switchOffForMoneyChange(tx, "tom", NOW);

    expect(world.next.get(schema.memberships)).toEqual([]);
    expect(world.next.get(schema.membershipMonths)).toEqual([]);
    expect(world.played.endInvitation.mock.calls.map((call) => [(call[1] as Row).id, call[2]])).toEqual([["m_a", "taken_back"], ["m_b", "taken_back"]]);
    expect(world.played.giveUpInStep.mock.calls.map((call) => [(call[1] as { month: Row }).month.id, call[2], call[4]])).toEqual([["mo_b", "card_step", undefined], ["mo_c", "given_up", "offer_off"]]);
    // Mia: nothing of her price or her time is touched, and nothing is turned into another money.
    expect(world.updates).toHaveLength(2);
    expect(world.updates[1].table).toBe(schema.memberships);
    expect(world.updates[1].set).toMatchObject({ offerStoppedAt: NOW, offerId: null, moreOfferId: null });
    expect(Object.keys(world.updates[1].set)).not.toEqual(expect.arrayContaining(["ownPricePer15Cents"]));
    expect(Object.keys(world.updates[1].set)).not.toEqual(expect.arrayContaining(["agreementId"]));
    // The email that exists, without its sentence about keeping the membership: she cannot keep one in another money.
    expect(world.played.queueOfferOffEmail.mock.calls.map((call) => [(call[1] as Row).id, call[2], call[3], call[4]])).toEqual([["m_d", ENDS, NOW, true]]);
    // Nothing is asked of Stripe inside the step: the helper lets the given-up payments go.
    expect(world.played.letHoldGo).not.toHaveBeenCalled();
  });
});
