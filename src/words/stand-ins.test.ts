import { describe, expect, it } from "vitest";
import { aboutTitle } from "@/lib/call-page/words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { NOTE_PAGE_WORDS } from "@/lib/home/note-page";
import { notesWithSaid, PERSON_WORDS } from "@/lib/home/person-words";
import { sentencesOf } from "@/lib/home/translated";
import { NAMELESS } from "@/lib/people/people-words";
import { ZONE_WORDS, zoneName, zoneSaid } from "@/lib/time-zones";
import { AREAS, words, type Area } from "./areas";
import { standIns } from "./stand-ins";

describe("the stand-ins for a person whose name cannot be said (plans/171, part 3, piece 3a)", () => {
  it("English is what the pages and the door write by hand today, to the letter", () => {
    const who = standIns("en");
    // "A customer" / "this customer", "A host" / "this host": the rule for a name that holds an email address.
    expect([who.customer.a, who.customer.this, who.host.a, who.host.this]).toEqual([NAMELESS.customer.name, NAMELESS.customer.inWords, NAMELESS.host.name, NAMELESS.host.inWords]);
    expect(who).toEqual({
      customer: { a: "A customer", the: "the customer", theFirst: "The customer", this: "this customer", thisFirst: "This customer" },
      host: { a: "A host", the: "the host", theFirst: "The host", this: "this host", thisFirst: "This host" },
      other: { the: "the other person", theFirst: "The other person" },
      member: { the: "the member", theFirst: "The member" },
    });
  });

  it("each stands once: the six part 2 already had are read from their own areas, and none was written a second time", () => {
    const who = standIns("en");
    expect([who.customer.the, who.customer.theFirst, who.host.the]).toEqual([AREAS.call.theCustomer, AREAS.call.customerFirst, AREAS.call.theHost]);
    expect([who.host.theFirst, who.host.thisFirst, who.host.a]).toEqual([AREAS.room.theHost, AREAS.request.thisHost, AREAS.following.namelessHost]);
    // No sentence of piece 3a's three areas is said by any other area. (An area of refusals may repeat a label: those are only ever looked up among themselves.)
    const mine: Area[] = ["time", "lists", "person"];
    const others = (Object.keys(AREAS) as Area[]).filter((area) => !mine.includes(area) && !area.endsWith("-refusals"));
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    const twice = mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)).filter((english) => elsewhere.has(english));
    expect(twice).toEqual([]);
  });

  it("a reader of another language gets each in their language: English while none is translated", () => {
    // (Nothing of these areas is translated yet: German reads the English, sentence by sentence.)
    expect(standIns("de")).toEqual(standIns("en"));
    expect(Object.keys(standIns("ja"))).toEqual(["customer", "host", "other", "member"]);
  });

  it('"My notes with Sam" is the heading her notes have everywhere today', () => {
    for (const name of ["Sam", "Sam Rivera", "this customer", "{name}"]) {
      const said = notesWithSaid(PERSON_WORDS, name, "en");
      expect(said).toBe(`My notes with ${name}`);
      expect(said).toBe(NOTE_PAGE_WORDS.about(name));
      expect(said).toBe(aboutTitle(name));
      expect(said).toBe(WAITING_WORDS.noteTitle(name));
    }
    expect(notesWithSaid(words("de", "person"), "Sam", "de")).toBe("My notes with Sam");
    // A made-up translation with the name first.
    expect(notesWithSaid({ notesWith: "{name}: meine Notizen" } as unknown as typeof PERSON_WORDS, "Sam", "de")).toBe("Sam: meine Notizen");
  });
});

describe("a time zone by its plain name, where a sentence used to show its key (piece 3a)", () => {
  it("is the short list's name, or the city of a zone the list has no line for; never the key", () => {
    expect(zoneSaid(ZONE_WORDS, "America/Los_Angeles")).toBe("Pacific Time (Los Angeles)");
    expect(zoneSaid(ZONE_WORDS, "Europe/Vienna")).toBe("Central Europe (Paris, Berlin, Madrid, Rome)");
    expect(zoneSaid(ZONE_WORDS, "America/Toronto")).toBe("Eastern Time (New York, Toronto)");
    expect(zoneSaid(ZONE_WORDS, "Asia/Kolkata")).toBe("Kolkata");
    expect(zoneSaid(ZONE_WORDS, "America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
    expect(zoneSaid(ZONE_WORDS, "UTC")).toBe("UTC");
    for (const zone of ["America/Los_Angeles", "Europe/Vienna", "Asia/Kolkata", "Pacific/Auckland"]) {
      expect(zoneSaid(ZONE_WORDS, zone)).toBe(zoneName(ZONE_WORDS, zone, zone));
      expect(zoneSaid(ZONE_WORDS, zone)).not.toContain("_");
      expect(zoneSaid(ZONE_WORDS, zone)).not.toContain("/");
    }
  });

  it("in the reader's language, from the area of zone names", () => {
    const made = { ...ZONE_WORDS, names: { ...ZONE_WORDS.names, losAngeles: "Pazifische Zeit (Los Angeles)" } } as unknown as typeof ZONE_WORDS;
    expect(zoneSaid(made, "America/Los_Angeles")).toBe("Pazifische Zeit (Los Angeles)");
    expect(zoneSaid(words("de", "zones"), "America/Los_Angeles")).toBe("Pacific Time (Los Angeles)");
  });
});
