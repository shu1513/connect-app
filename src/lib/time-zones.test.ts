import { describe, expect, it, vi } from "vitest";
import { translated } from "@/lib/home/translated";
import { hourInZone, isTimeZone, OLD_ZONE_DATA_WORDS, placesWithOldClocks, timeZones, zoneAtSignUp, ZONE_WORDS, zoneChoices, zoneCity, zoneGroups, zoneList, zoneName } from "./time-zones";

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

describe("the short list of time zones (plans/96)", () => {
  const lines = zoneGroups(ZONE_WORDS).flatMap((group) => group.lines);
  const everyZone = lines.flatMap((line) => [line.zone, ...(line.also ?? [])]);

  /** Every sixth hour of 2027: enough to see a clock that changes on another day, or not at all. */
  const moments = Array.from({ length: 365 * 4 }, (_, index) => new Date(Date.UTC(2027, 0, 1, index * 6)));
  /** A zone's clock through that year: how far it is from UTC at each of those moments, in minutes. */
  function clockOf(zone: string): string {
    const format = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    return moments
      .map((at) => {
        const parts = format.formatToParts(at);
        const part = (type: string) => Number(parts.find((one) => one.type === type)?.value);
        return (Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute")) - at.getTime()) / 60000;
      })
      .join(",");
  }

  it("has 24 lines in three groups, and names no zone and no line twice", () => {
    expect(zoneGroups(ZONE_WORDS).map((group) => group.title)).toEqual(["United States and Canada", "Europe", "Asia and Pacific"]);
    expect(lines).toHaveLength(24);
    expect(new Set(everyZone).size).toBe(everyZone.length);
    expect(new Set(lines.map((line) => line.name)).size).toBe(lines.length);
  });

  it("saves the right zone for each line", () => {
    expect(lines.map((line) => [line.name, line.zone])).toEqual([
      ["Eastern Time (New York, Toronto)", "America/New_York"],
      ["Central Time (Chicago)", "America/Chicago"],
      ["Mountain Time (Denver)", "America/Denver"],
      ["Arizona (Phoenix)", "America/Phoenix"],
      ["Pacific Time (Los Angeles)", "America/Los_Angeles"],
      ["Alaska (Anchorage)", "America/Anchorage"],
      ["Hawaii (Honolulu)", "Pacific/Honolulu"],
      ["Atlantic Time (Halifax)", "America/Halifax"],
      ["Newfoundland (St. John's)", "America/St_Johns"],
      ["Manitoba (Winnipeg)", "America/Winnipeg"],
      ["Saskatchewan (Regina)", "America/Regina"],
      ["Alberta (Edmonton)", "America/Edmonton"],
      ["British Columbia (Vancouver)", "America/Vancouver"],
      ["Western Europe (London, Dublin, Lisbon)", "Europe/London"],
      ["Central Europe (Paris, Berlin, Madrid, Rome)", "Europe/Paris"],
      ["Eastern Europe (Athens, Helsinki, Bucharest)", "Europe/Athens"],
      ["Singapore, Hong Kong", "Asia/Singapore"],
      ["Japan (Tokyo)", "Asia/Tokyo"],
      ["Australia (Sydney, Melbourne)", "Australia/Sydney"],
      ["Australia (Brisbane)", "Australia/Brisbane"],
      ["Australia (Adelaide)", "Australia/Adelaide"],
      ["Australia (Darwin)", "Australia/Darwin"],
      ["Australia (Perth)", "Australia/Perth"],
      ["New Zealand (Auckland)", "Pacific/Auckland"],
    ]);
  });

  it("offers only zones Connect accepts", () => {
    for (const zone of everyZone) expect(isTimeZone(zone), zone).toBe(true);
  });

  // Read from the zone data of the machine the test runs on. It failed on GitHub (data of 2026) and not on a
  // laptop with data of 2024, when Winnipeg and Edmonton still stood under Chicago and Denver: Manitoba and
  // Alberta had stopped changing their clocks. That is what this test is for.
  it("puts a zone under a line only when it keeps the line's clock through a whole year", () => {
    for (const line of lines) {
      const clock = clockOf(line.zone);
      for (const zone of line.also ?? []) expect(clockOf(zone), `${zone} under ${line.name}`).toBe(clock);
    }
  });

  it("keeps apart the places that do not change their clocks in summer", () => {
    expect(clockOf("America/Phoenix")).not.toBe(clockOf("America/Denver"));
    expect(clockOf("America/Regina")).not.toBe(clockOf("America/Chicago"));
    expect(clockOf("Australia/Brisbane")).not.toBe(clockOf("Australia/Sydney"));
    expect(clockOf("Australia/Darwin")).not.toBe(clockOf("Australia/Adelaide"));
  });

  it("is the plain list for someone with no zone", () => {
    const { first, groups } = zoneChoices(ZONE_WORDS, null);
    expect(first).toBeNull();
    expect(groups.flatMap((group) => group.choices)).toEqual(lines.map(({ zone, name }) => ({ zone, name })));
    expect(zoneList(ZONE_WORDS, null)).toHaveLength(24);
  });

  it("is the same list for someone whose zone is a line's own", () => {
    expect(zoneChoices(ZONE_WORDS, "America/Los_Angeles")).toEqual(zoneChoices(ZONE_WORDS, null));
    expect(zoneList(ZONE_WORDS, "America/Los_Angeles")).toContainEqual({ zone: "America/Los_Angeles", name: "Pacific Time (Los Angeles)" });
  });

  it("lets a line stand for the person's own zone, and keeps their zone as what is saved", () => {
    const list = zoneList(ZONE_WORDS, "Europe/Vienna");
    expect(list).toHaveLength(24);
    expect(list).toContainEqual({ zone: "Europe/Vienna", name: "Central Europe (Paris, Berlin, Madrid, Rome)" });
    expect(list.map((one) => one.zone)).not.toContain("Europe/Paris");
    expect(zoneChoices(ZONE_WORDS, "Europe/Vienna").first).toBeNull();
    expect(zoneList(ZONE_WORDS, "America/Toronto")).toContainEqual({ zone: "America/Toronto", name: "Eastern Time (New York, Toronto)" });
    expect(zoneList(ZONE_WORDS, "Asia/Hong_Kong")).toContainEqual({ zone: "Asia/Hong_Kong", name: "Singapore, Hong Kong" });
  });

  it("puts a zone that has no line first, by its city", () => {
    expect(zoneChoices(ZONE_WORDS, "Asia/Kolkata").first).toEqual({ zone: "Asia/Kolkata", name: "Kolkata" });
    const list = zoneList(ZONE_WORDS, "Asia/Kolkata");
    expect(list[0]).toEqual({ zone: "Asia/Kolkata", name: "Kolkata" });
    expect(list.slice(1)).toEqual(zoneList(ZONE_WORDS, null));
    expect(zoneCity("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(zoneCity("UTC")).toBe("UTC");
  });

  it("names a zone in plain words for the line above a host's calendar", () => {
    // The visitor's own zone, and another one picked from the list built around it.
    expect(zoneName(ZONE_WORDS, "America/Los_Angeles", "America/Los_Angeles")).toBe("Pacific Time (Los Angeles)");
    expect(zoneName(ZONE_WORDS, "America/New_York", "America/Los_Angeles")).toBe("Eastern Time (New York, Toronto)");
    // A zone that stands under a line keeps that line's name, also when the list was built for someone else.
    expect(zoneName(ZONE_WORDS, "Europe/Vienna", "Europe/Vienna")).toBe("Central Europe (Paris, Berlin, Madrid, Rome)");
    expect(zoneName(ZONE_WORDS, "America/Toronto", "America/Los_Angeles")).toBe("Eastern Time (New York, Toronto)");
    // No line: its city.
    expect(zoneName(ZONE_WORDS, "Asia/Kolkata", "Asia/Kolkata")).toBe("Kolkata");
    expect(zoneName(ZONE_WORDS, "Asia/Kolkata", null)).toBe("Kolkata");
  });

  it("names the lines and the groups in the reader's language, and saves the same zones (plans/171, piece 2a)", () => {
    // A made-up translation of two names and one group; no translation file is read.
    const german = translated(ZONE_WORDS, {
      "names.losAngeles": [ZONE_WORDS.names.losAngeles, "Pazifische Zeit (Los Angeles)"],
      "names.paris": [ZONE_WORDS.names.paris, "Mitteleuropa (Paris, Berlin, Madrid, Rom)"],
      "groups.europe": [ZONE_WORDS.groups.europe, "Europa"],
    });
    expect(zoneName(german, "America/Los_Angeles", null)).toBe("Pazifische Zeit (Los Angeles)");
    expect(zoneName(german, "Europe/Vienna", "Europe/Vienna")).toBe("Mitteleuropa (Paris, Berlin, Madrid, Rom)");
    expect(zoneList(german, "Europe/Vienna")).toContainEqual({ zone: "Europe/Vienna", name: "Mitteleuropa (Paris, Berlin, Madrid, Rom)" });
    expect(zoneChoices(german, null).groups.map((group) => group.title)).toEqual([ZONE_WORDS.groups.northAmerica, "Europa", ZONE_WORDS.groups.asiaPacific]);
    // A name that waits for its translation stands in English, and what is saved never changes.
    expect(zoneName(german, "America/New_York", null)).toBe("Eastern Time (New York, Toronto)");
    expect(zoneList(german, null).map((one) => one.zone)).toEqual(zoneList(ZONE_WORDS, null).map((one) => one.zone));
  });

  it("never names a zone twice, whoever it is for", () => {
    for (const own of [null, ...timeZones()]) {
      const zones = zoneList(ZONE_WORDS, own).map((one) => one.zone);
      expect(new Set(zones).size, String(own)).toBe(zones.length);
      if (own) expect(zones, own).toContain(own);
    }
  });
});

describe("zone data that does not know the clocks of 2026 (plans/96, second part)", () => {
  // The hours on the three provinces' clocks at 18:00 UTC on 15 January 2027, by data of 2026 and by older data.
  const since2026: Record<string, number> = { "America/Winnipeg": 13, "America/Edmonton": 12, "America/Vancouver": 11 };
  const before: Record<string, number> = { "America/Winnipeg": 12, "America/Edmonton": 11, "America/Vancouver": 10 };

  it("reads the hour on a zone's clocks at the moment it is asked about, as a plain number", () => {
    // Places whose clocks did not change their rules in these years, in winter and in summer.
    const winter = new Date(Date.UTC(2027, 0, 15, 18));
    const summer = new Date(Date.UTC(2027, 6, 15, 18));
    expect(hourInZone("UTC", winter)).toBe(18);
    expect(hourInZone("Asia/Tokyo", winter)).toBe(3);
    expect(hourInZone("America/New_York", winter)).toBe(13);
    expect(hourInZone("America/New_York", summer)).toBe(14);
    expect(hourInZone("Asia/Kolkata", new Date(Date.UTC(2027, 0, 15, 18, 30)))).toBe(0);
  });

  it("names nobody on a machine that knows the clocks of 2026, and all three on one from before", () => {
    expect(placesWithOldClocks((zone) => since2026[zone])).toEqual([]);
    expect(placesWithOldClocks((zone) => before[zone])).toEqual(["Manitoba", "Alberta", "British Columbia"]);
  });

  it("names only the provinces a machine gets wrong: the changes came into the data one after another", () => {
    expect(placesWithOldClocks((zone) => (zone === "America/Winnipeg" ? before : since2026)[zone])).toEqual(["Manitoba"]);
    expect(placesWithOldClocks((zone) => (zone === "America/Vancouver" ? since2026 : before)[zone])).toEqual(["Manitoba", "Alberta"]);
  });

  it("asks about a winter moment, when the old and the new clocks differ", () => {
    const asked: Date[] = [];
    placesWithOldClocks((zone, at) => (asked.push(at), since2026[zone]));
    expect(asked.map((at) => at.toISOString())).toEqual(Array(3).fill("2027-01-15T18:00:00.000Z"));
  });

  it("agrees with what this machine itself says about the three provinces", () => {
    const winter = new Date(Date.UTC(2027, 0, 15, 18));
    const wrongHere = Object.keys(since2026).filter((zone) => hourInZone(zone, winter) !== since2026[zone]);
    expect(placesWithOldClocks()).toHaveLength(wrongHere.length);
  });

  it("says which provinces, in words", () => {
    expect(OLD_ZONE_DATA_WORDS.words(["Manitoba"])).toContain("the clocks in Manitoba no longer change");
    expect(OLD_ZONE_DATA_WORDS.words(["Manitoba", "Alberta"])).toContain("the clocks in Manitoba and Alberta no longer change");
    expect(OLD_ZONE_DATA_WORDS.log(["Manitoba", "Alberta", "British Columbia"])).toContain("the clocks in Manitoba, Alberta and British Columbia,");
  });
});
