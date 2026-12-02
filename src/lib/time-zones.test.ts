import { describe, expect, it, vi } from "vitest";
import { isTimeZone, timeZones, zoneAtSignUp } from "./time-zones";

describe("the time zones we accept", () => {
  it("has today's names, which phones report, also where the runtime lists only an older one", () => {
    for (const zone of ["Asia/Kolkata", "Asia/Ho_Chi_Minh", "America/Indiana/Indianapolis", "America/Argentina/Buenos_Aires"]) {
      expect(timeZones(), zone).toContain(zone);
      expect(isTimeZone(zone), zone).toBe(true);
    }
  });

  it("adds today's name when the runtime lists only the older one", () => {
    const listed = vi.spyOn(Intl, "supportedValuesOf").mockReturnValue(["Asia/Calcutta", "UTC"]);
    try {
      expect(timeZones()).toEqual(expect.arrayContaining(["Asia/Calcutta", "Asia/Kolkata"]));
      expect(isTimeZone("Asia/Kolkata")).toBe(true);
    } finally {
      listed.mockRestore();
    }
  });

  it("keeps what was there, with UTC, and nothing that is no zone", () => {
    for (const zone of ["UTC", "America/New_York", "Europe/London", ...Intl.supportedValuesOf("timeZone")]) expect(isTimeZone(zone), zone).toBe(true);
    expect(isTimeZone("Asia/Nowhere")).toBe(false);
    expect(isTimeZone("")).toBe(false);
  });

  it("names no zone twice, and only zones the runtime can work with", () => {
    const zones = timeZones();
    expect(new Set(zones).size).toBe(zones.length);
    for (const zone of zones) expect(() => new Intl.DateTimeFormat("en", { timeZone: zone }), zone).not.toThrow();
  });
});

describe("the time zone kept at the end of signing up", () => {
  it("keeps the browser's or the phone's own zone for someone who has none", () => {
    expect(zoneAtSignUp(null, "Europe/London")).toBe("Europe/London");
    expect(zoneAtSignUp(null, "Asia/Kolkata")).toBe("Asia/Kolkata");
  });

  it("keeps a zone the person has saved already, whatever is sent", () => {
    expect(zoneAtSignUp("America/New_York", "Europe/London")).toBe("America/New_York");
    expect(zoneAtSignUp("America/New_York", "")).toBe("America/New_York");
    expect(zoneAtSignUp("America/New_York", "Mars/Olympus")).toBe("America/New_York");
  });

  it("keeps none when nothing usable was sent, and never refuses", () => {
    for (const sent of ["", "Mars/Olympus", "america/new_york ", "Etc/Unknown"]) expect(zoneAtSignUp(null, sent), sent).toBeNull();
  });
});
