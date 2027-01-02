import { describe, expect, it } from "vitest";
import { accountOfPlaceKey, AT_CONNECT, choosePlace, placeKeyOf, placeMarkOf, placesInOrder, readSeen, seenOf, stillThePlace } from "./collect-place";

const day = (n: number) => new Date(Date.UTC(2026, 10, n));
type Share = { id: string; place: string | null; paidAt: Date | null };
const inOrder = (shares: Share[]) => placesInOrder(shares, (share) => share.place, (share) => share.paidAt);

describe("the place of a share", () => {
  const inLondon = { country: "GB", accountId: "acct_uk" };
  const inSydney = { country: "AU", accountId: "acct_au" };

  it("is with Connect for a payment made Connect's way, wherever the host is now", () => {
    expect(placeKeyOf({ sellerCountry: null, sellerAccountId: null }, inLondon)).toBe(AT_CONNECT);
    expect(placeKeyOf({ sellerCountry: null, sellerAccountId: null }, inSydney)).toBe(AT_CONNECT);
  });

  it("is the account written on a payment made in her name, also after she has moved away", () => {
    expect(placeKeyOf({ sellerCountry: "AU", sellerAccountId: "acct_au" }, inSydney)).toBe("acct_au");
    expect(placeKeyOf({ sellerCountry: "AU", sellerAccountId: "acct_au" }, inLondon)).toBe("acct_au");
  });

  it("is the linked account for a payment from before the account was written down, while she is still in that country", () => {
    expect(placeKeyOf({ sellerCountry: "AU", sellerAccountId: null }, inSydney)).toBe("acct_au");
  });

  it("is not known for such a payment once she has moved: it is in no place", () => {
    expect(placeKeyOf({ sellerCountry: "AU", sellerAccountId: null }, inLondon)).toBeNull();
  });
});

describe("a host's places in order", () => {
  it("is one place for a host who never moved", () => {
    const places = inOrder([
      { id: "a", place: AT_CONNECT, paidAt: day(3) },
      { id: "b", place: AT_CONNECT, paidAt: day(1) },
    ]);
    expect(places.map((place) => place.key)).toEqual([AT_CONNECT]);
    expect(places[0].shares.map((share) => share.id)).toEqual(["a", "b"]);
  });

  it("puts the place with the oldest money first (Tom: London calls before the move, Sydney calls after)", () => {
    const places = inOrder([
      { id: "sydney-1", place: "acct_au", paidAt: day(20) },
      { id: "london-1", place: AT_CONNECT, paidAt: day(5) },
      { id: "sydney-2", place: "acct_au", paidAt: day(22) },
      { id: "london-2", place: AT_CONNECT, paidAt: day(25) },
    ]);
    expect(places.map((place) => place.key)).toEqual([AT_CONNECT, "acct_au"]);
    expect(places[0].shares.map((share) => share.id)).toEqual(["london-1", "london-2"]);
    expect(places[1].shares.map((share) => share.id)).toEqual(["sydney-1", "sydney-2"]);
  });

  it("and the other way round for Mia, who moved from Sydney to London", () => {
    const places = inOrder([
      { id: "london", place: AT_CONNECT, paidAt: day(20) },
      { id: "sydney", place: "acct_au", paidAt: day(5) },
    ]);
    expect(places.map((place) => place.key)).toEqual(["acct_au", AT_CONNECT]);
  });

  it("leaves out a share whose place is not known, and orders places of the same age by name", () => {
    const places = inOrder([
      { id: "x", place: null, paidAt: day(1) },
      { id: "b", place: "acct_b", paidAt: day(2) },
      { id: "a", place: "acct_a", paidAt: day(2) },
      { id: "undated", place: "acct_0", paidAt: null },
    ]);
    expect(places.map((place) => place.key)).toEqual(["acct_a", "acct_b", "acct_0"]);
  });
});

describe("the place a collection takes", () => {
  const places = [{ key: "acct_sg" }, { key: AT_CONNECT }, { key: "acct_au" }];

  it("is nothing for a host with nothing ready", () => {
    expect(choosePlace([], () => true)).toBeNull();
  });

  it("is the place with the oldest money when it can be paid", () => {
    expect(choosePlace(places, () => true)).toEqual({ place: { key: "acct_sg" }, passedOver: [] });
  });

  it("passes over a place that cannot be paid now (Mia's 60 Singapore cents, under the bank's smallest payment)", () => {
    expect(choosePlace(places, (place) => place.key !== "acct_sg")).toEqual({ place: { key: AT_CONNECT }, passedOver: ["acct_sg"] });
    expect(choosePlace(places, (place) => place.key === "acct_au")).toEqual({ place: { key: "acct_au" }, passedOver: ["acct_sg", AT_CONNECT] });
  });

  it("is the first place when none can be paid, so that she is told why", () => {
    expect(choosePlace(places, () => false)).toEqual({ place: { key: "acct_sg" }, passedOver: [] });
  });
});

describe("the chosen place, looked at again with the shares locked", () => {
  it("stands when it still comes first", () => {
    expect(stillThePlace([{ key: AT_CONNECT }, { key: "acct_au" }], { key: AT_CONNECT, passedOver: [] })).toBe(true);
  });

  it("stands when only places that were passed over come before it", () => {
    expect(stillThePlace([{ key: "acct_sg" }, { key: AT_CONNECT }], { key: AT_CONNECT, passedOver: ["acct_sg"] })).toBe(true);
  });

  it("does not stand when an older place has become ready meanwhile", () => {
    expect(stillThePlace([{ key: "acct_au" }, { key: AT_CONNECT }], { key: AT_CONNECT, passedOver: [] })).toBe(false);
  });

  it("does not stand when the chosen place has nothing left and another has", () => {
    expect(stillThePlace([{ key: "acct_au" }], { key: AT_CONNECT, passedOver: [] })).toBe(false);
    expect(stillThePlace([{ key: "acct_sg" }], { key: AT_CONNECT, passedOver: ["acct_sg"] })).toBe(false);
  });
});

describe("one collection is counted in one money (plans/182, part 9)", () => {
  const sydney = { country: "AU", accountId: "acct_sydney" };

  it("a payment in US dollars keeps the place it always had: the account", () => {
    expect(placeKeyOf({ sellerCountry: "AU", sellerAccountId: "acct_sydney", currency: "usd" }, sydney)).toBe("acct_sydney");
    expect(placeKeyOf({ sellerCountry: "AU", sellerAccountId: "acct_sydney" }, sydney)).toBe("acct_sydney");
    expect(placeKeyOf({ sellerCountry: null, sellerAccountId: null, currency: "usd" }, sydney)).toBe(AT_CONNECT);
  });

  it("a payment in her own money is a place of its own in the same account, and the account is read back from it", () => {
    const key = placeKeyOf({ sellerCountry: "AU", sellerAccountId: "acct_sydney", currency: "aud" }, sydney);
    expect(key).toBe("acct_sydney|aud");
    expect(accountOfPlaceKey(key!)).toBe("acct_sydney");
    expect(accountOfPlaceKey("acct_sydney")).toBe("acct_sydney");
    // (An account that cannot be known is still no place.)
    expect(placeKeyOf({ sellerCountry: "AU", sellerAccountId: null, currency: "aud" }, { country: "GB", accountId: "acct_london" })).toBeNull();
  });

  it("shares in two moneys in one account are two places, the one with the oldest money first", () => {
    const shares = [
      { id: "a", payment: { sellerCountry: "AU", sellerAccountId: "acct_sydney", currency: "aud" }, at: new Date("2026-12-20T00:00:00Z") },
      { id: "b", payment: { sellerCountry: "AU", sellerAccountId: "acct_sydney", currency: "usd" }, at: new Date("2026-12-10T00:00:00Z") },
      { id: "c", payment: { sellerCountry: "AU", sellerAccountId: "acct_sydney", currency: "aud" }, at: new Date("2026-12-21T00:00:00Z") },
    ];
    const places = placesInOrder(shares, (share) => placeKeyOf(share.payment, sydney), (share) => share.at);
    expect(places.map((place) => [place.key, place.shares.map((share) => share.id)])).toEqual([
      ["acct_sydney", ["b"]],
      ["acct_sydney|aud", ["a", "c"]],
    ]);
  });
});

describe("what a press carries back of its page (plans/209, part B)", () => {
  it("is the figures alone for a page that names no place, as before", () => {
    expect(seenOf({ sendCents: 5475, feeCents: 25 })).toBe("usd:5475:25");
    expect(seenOf({ sendCents: 13_142, feeCents: 58, currency: "aud" })).toBe("aud:13142:58");
    expect(readSeen("usd:5475:25")).toEqual({ figures: "usd:5475:25", place: null });
  });

  it("carries the place as a mark after the figures, and never the account's number", () => {
    const carried = seenOf({ sendCents: 5475, feeCents: 25 }, "acct_sydney|aud");
    expect(carried).toBe(`usd:5475:25:${placeMarkOf("acct_sydney|aud")}`);
    expect(carried).not.toContain("acct_");
    expect(readSeen(carried)).toEqual({ figures: "usd:5475:25", place: placeMarkOf("acct_sydney|aud") });
  });

  it("gives two places two marks, and one place the same mark every time", () => {
    expect(placeMarkOf(AT_CONNECT)).toBe(placeMarkOf("connect"));
    expect(placeMarkOf(AT_CONNECT)).not.toBe(placeMarkOf("acct_sydney"));
    expect(placeMarkOf("acct_sydney")).not.toBe(placeMarkOf("acct_sydney|aud"));
    expect(placeMarkOf("acct_sydney")).toMatch(/^[0-9a-f]{16}$/);
  });

  it("reads the figures of a press that is not in this form as they came, so that they match nothing", () => {
    expect(readSeen("")).toEqual({ figures: "", place: null });
    expect(readSeen("usd:1")).toEqual({ figures: "usd:1", place: null });
  });
});
