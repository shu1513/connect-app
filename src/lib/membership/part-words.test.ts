import { describe, expect, it, vi } from "vitest";

// (The request's words read the money format from a file that also opens the database.)
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { PASSED_OVER } from "@/lib/booking/rules";
import { requestPrice, stageWords } from "@/lib/booking/request-words";
import { requestWords } from "@/lib/home/words";
import { partOfferLine, partPrice, partsOfBooking } from "./part-words";

describe("the words of a call paid partly with member time (plans/169)", () => {
  const request = { stage: "waiting", source: "customer", endedReason: null, totalCents: 667, lengthMinutes: 15, partMonthId: "a-month", memberMinutes: 10 };

  it("the offer and the price say both parts", () => {
    expect(partOfferLine({ lengthMinutes: 15, memberMinutes: 10, cardCents: 667 })).toBe("15 minutes: your 10 minutes + $6.67");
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

  it("a request whose member time was gone at her yes says so, and never that she took another request", () => {
    const gone = { ...request, stage: "passed_over", endedReason: PASSED_OVER.memberTime };
    expect(stageWords(gone, "customer")).toBe("Your member time for this request was no longer there.");
    expect(stageWords(gone, "host")).toBe("This request could no longer be accepted.");
    expect(requestWords(gone)).toBe("the member time for it was no longer there");
  });
});
