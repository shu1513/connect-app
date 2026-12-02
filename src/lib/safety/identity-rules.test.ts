import { describe, expect, it } from "vitest";
import { adultAt } from "./identity-rules";

// Born on 2 December 2008: the 18th birthday is 2 December 2026.
const born = { year: 2008, month: 12, day: 2 };
const at = (iso: string) => new Date(iso).getTime();

describe("adultAt: 18 or older, wherever on Earth the person is", () => {
  it("is plainly decided well away from the 18th birthday", () => {
    expect(adultAt(born, at("2026-11-20T12:00:00Z"))).toBe(false);
    expect(adultAt(born, at("2027-01-05T12:00:00Z"))).toBe(true);
    expect(adultAt({ year: 1990, month: 6, day: 15 }, at("2026-12-01T00:00:00Z"))).toBe(true);
  });

  it("says under 18 only while the birthday has begun nowhere (the first place is 14 hours ahead of UTC)", () => {
    expect(adultAt(born, at("2026-12-01T09:59:59Z"))).toBe(false);
    expect(adultAt(born, at("2026-12-01T10:00:00Z"))).toBeNull();
  });

  it("says adult only once the birthday has begun everywhere (the last place is 12 hours behind UTC)", () => {
    expect(adultAt(born, at("2026-12-02T11:59:59Z"))).toBeNull();
    expect(adultAt(born, at("2026-12-02T12:00:00Z"))).toBe(true);
  });

  it("leaves it open in between: a host in Sydney on her birthday morning is not paused, one in Los Angeles the evening before does not pass", () => {
    expect(adultAt(born, at("2026-12-01T22:00:00Z"))).toBeNull(); // 09:00 on 2 December in Sydney
    expect(adultAt(born, at("2026-12-02T00:00:00Z"))).toBeNull(); // 16:00 on 1 December in Los Angeles
  });
});
