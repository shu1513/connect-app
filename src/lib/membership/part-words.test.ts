import { describe, expect, it, vi } from "vitest";

// (The request's words read the money format from a file that also opens the database.)
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { PASSED_OVER } from "@/lib/booking/rules";
import { requestPrice, stageWords } from "@/lib/booking/request-words";
import { requestWords } from "@/lib/home/words";
import { partChargeLabel, partOfferLine, partPrice, partsOfBooking } from "./part-words";

describe("the words of a call paid partly with member time (plans/169)", () => {
  const request = { stage: "waiting", source: "customer", endedReason: null, totalCents: 667, lengthMinutes: 15, partMonthId: "a-month", memberMinutes: 10 };

  it("the offer and the price say both parts", () => {
    expect(partOfferLine({ lengthMinutes: 15, memberMinutes: 10, cardCents: 667 })).toBe("15 minutes: your 10 member minutes + $6.67");
    expect(partPrice({ memberMinutes: 10, cardCents: 667 })).toBe("10 min member time + $6.67");
  });

  it("the two parts are read from the request; an ordinary request has none", () => {
    expect(partsOfBooking(request)).toEqual({ memberMinutes: 10, cardCents: 667 });
    expect(partsOfBooking({ totalCents: 2000 })).toBeNull();
    expect(partsOfBooking({ totalCents: 2000, partMonthId: null, memberMinutes: null })).toBeNull();
  });

  it("the request's price line says both parts, for both people", () => {
    expect(requestPrice(request, "customer")).toEqual({ label: "Price", words: "10 min member time + $6.67" });
    expect(requestPrice(request, "host")).toEqual({ label: "Price", words: "10 min member time + $6.67" });
    expect(requestPrice({ ...request, partMonthId: null, memberMinutes: null }, "host").words).toBe("$6.67");
  });

  it("each charge of such a call is named by its minutes; a charge of any other call is not named here", () => {
    const at = (minute: number) => new Date(Date.UTC(2027, 0, 10, 20, minute));
    const card = { id: "card", extensionId: null, coversFrom: at(0), coversUntil: at(5) };
    const member = { id: "member", extensionId: "its-row", coversFrom: at(5), coversUntil: at(15) };
    const added = { id: "added", extensionId: "another-row", coversFrom: at(15), coversUntil: at(25) };
    expect(partChargeLabel(card, "member")).toBe("The 5 minutes paid by card");
    expect(partChargeLabel(member, "member")).toBe("The 10 minutes of member time");
    expect(partChargeLabel(added, "member")).toBeNull();
    expect(partChargeLabel(card, null)).toBeNull();
  });

  it("a request whose member time was gone at her yes says so, and never that she took another request", () => {
    const gone = { ...request, stage: "passed_over", endedReason: PASSED_OVER.memberTime };
    expect(stageWords(gone, "customer")).toBe("Your member time for this request was no longer there.");
    expect(stageWords(gone, "host")).toBe("This request could no longer be accepted.");
    expect(requestWords(gone)).toBe("the member time for it was no longer there");
  });
});

describe("a call paid partly with member time, in another money (plans/182-a-hosts-own-currency.md, part 7)", () => {
  it("the card part is written in the money of the request, which is the month's", () => {
    expect(partOfferLine({ lengthMinutes: 15, memberMinutes: 10, cardCents: 667, currency: "aud" })).toBe("15 minutes: your 10 member minutes + A$6.67");
    expect(partPrice({ memberMinutes: 10, cardCents: 667, currency: "aud" })).toBe("10 min member time + A$6.67");
    expect(partOfferLine({ lengthMinutes: 15, memberMinutes: 10, cardCents: 667, currency: "usd" })).toBe("15 minutes: your 10 member minutes + $6.67");
    expect(partPrice({ memberMinutes: 10, cardCents: 667, currency: "usd" })).toBe("10 min member time + $6.67");
  });

  it("the request hands its money on with its two parts; a request with none says none, and reads as US dollars", () => {
    const request = { totalCents: 667, partMonthId: "a-month", memberMinutes: 10 };
    expect(partsOfBooking({ ...request, currency: "aud" })).toEqual({ memberMinutes: 10, cardCents: 667, currency: "aud" });
    expect(partsOfBooking(request)).toEqual({ memberMinutes: 10, cardCents: 667 });
    expect(partPrice(partsOfBooking({ ...request, currency: "aud" })!)).toBe("10 min member time + A$6.67");
    expect(requestPrice({ stage: "waiting", source: "customer", endedReason: null, lengthMinutes: 15, ...request, currency: "aud" }, "customer").words).toBe("10 min member time + A$6.67");
  });
});
