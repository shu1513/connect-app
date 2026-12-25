import { describe, expect, it } from "vitest";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { MEMBERSHIP_WORDS } from "@/lib/membership/member-sentences";
import { DELETE_ACCOUNT_WORDS } from "@/lib/profiles/delete-words";
import { AREAS } from "@/words/areas";
import { entryFile, googleCalendarLink, outlookCalendarLink, type CalendarEntry } from "./button";
import { CALENDAR_ENTRY_WORDS, ENGLISH_ENTRY, entryWritten, type EntrySet } from "./entry-words";
import { googleEntryBody } from "./google";
import { CALENDAR_SENTENCE, calendarFeed, calendarFile, calendarTitle, calendarUid, methodOf, otherPersonNamed } from "./ics";
import { microsoftEventBody } from "./microsoft";

// plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5n: a calendar entry in the receiver's language.

const CALL = "6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f";
const PAGE = `https://example.test/calls/${CALL}`;
const startsAt = new Date("2026-12-23T22:00:00.000Z");
const endsAt = new Date("2026-12-23T22:30:00.000Z");
const writtenAt = new Date("2026-12-17T18:05:09.123Z");

/**
 * Made-up translations, only to show that each language orders a sentence its own way: the app's name comes first
 * in the title, and the sentence's blank has moved. No translation file is read.
 */
const germanWords = translated(CALENDAR_ENTRY_WORDS, {
  title: [CALENDAR_ENTRY_WORDS.title, "{app}: Gespräch mit {name}"],
  sentence: [CALENDAR_ENTRY_WORDS.sentence, "Öffne {app}, um dieses Gespräch zu verschieben oder abzusagen."],
});
const german: EntrySet = { words: germanWords, yourHost: "deiner Gastgeberin", yourCustomer: "deinem Kunden" };

/** The file's lines as a calendar reads them: folded lines put together again. */
const lines = (file: string) => file.replace(/\r\n /g, "").split("\r\n");
const field = (file: string, name: string) => lines(file).find((line) => line.startsWith(`${name}:`) || line.startsWith(`${name};`));

describe('the words of a calendar entry (the area "calendar-entry")', () => {
  it("is an area of its own, of two sentences, each one sound; the two stand-ins stand once, in the areas that had them", () => {
    expect(AREAS["calendar-entry"]).toBe(CALENDAR_ENTRY_WORDS);
    const sentences = sentencesOf(CALENDAR_ENTRY_WORDS);
    expect(sentences.map((one) => one.english)).toEqual(["Call with {name} ({app})", "To move or cancel this call, open it on {app}."]);
    expect(sentences.flatMap((one) => faultsOfEnglish(one.english).map((fault) => `${one.name}: ${fault}`))).toEqual([]);
    expect([ENGLISH_ENTRY.yourHost, ENGLISH_ENTRY.yourCustomer]).toEqual(["your host", "your customer"]);
    expect(ENGLISH_ENTRY.yourHost).toBe(AREAS.membership.yourHost);
    expect(ENGLISH_ENTRY.yourHost).toBe(MEMBERSHIP_WORDS.yourHost);
    expect(ENGLISH_ENTRY.yourCustomer).toBe(AREAS["delete-account"].yourCustomer);
    expect(ENGLISH_ENTRY.yourCustomer).toBe(DELETE_ACCOUNT_WORDS.yourCustomer);
  });

  it("an English person's entry is to the letter what it was", () => {
    expect(entryWritten(ENGLISH_ENTRY, "en", { name: "Maya Lopez", is: "host" })).toEqual({ title: "Call with Maya Lopez (Creator Blvd)", sentence: "To move or cancel this call, open it on Creator Blvd." });
    expect(CALENDAR_SENTENCE).toBe("To move or cancel this call, open it on Creator Blvd.");
    expect(calendarTitle("Maya Lopez")).toBe("Call with Maya Lopez (Creator Blvd)");
    expect({ title: calendarTitle("Maya Lopez"), sentence: CALENDAR_SENTENCE }).toEqual(entryWritten(ENGLISH_ENTRY, "en", { name: "Maya Lopez", is: "host" }));
    // Every name that takes another way, for each of the two people: as the title was made before there were languages.
    const names = ["Maya Lopez", "tom@example.test", "Maya (maya@example.test)", "  ", "", null, "Zoë Müller-Lüdenscheidt 🎉", "Maya; Lopez, Jr.\\\nATTENDEE:mailto:other", "Maya & Co #1 &location=elsewhere", "山田 太郎", "  Priya Shah  "];
    for (const name of names) {
      for (const is of ["host", "customer"] as const) {
        expect(entryWritten(ENGLISH_ENTRY, "en", { name, is }).title, `${name}, ${is}`).toBe(`Call with ${otherPersonNamed(name, is)} (Creator Blvd)`);
      }
    }
    expect(entryWritten(ENGLISH_ENTRY, "en", { name: "tom@example.test", is: "customer" }).title).toBe("Call with your customer (Creator Blvd)");
    expect(entryWritten(ENGLISH_ENTRY, "en", { name: null, is: "host" }).title).toBe("Call with your host (Creator Blvd)");
  });

  it("a name is put in as it is: braces in it are no blanks", () => {
    expect(entryWritten(ENGLISH_ENTRY, "en", { name: "Sam {name} {app} #", is: "customer" }).title).toBe("Call with Sam {name} {app} # (Creator Blvd)");
    expect(entryWritten(german, "de", { name: "Sam {name} {app} #", is: "customer" }).title).toBe("Creator Blvd: Gespräch mit Sam {name} {app} #");
  });

  it("a German person's entry: both sentences in German, each in its own order, whoever the other person is", () => {
    expect(entryWritten(german, "de", { name: "Maya Lopez", is: "host" })).toEqual({ title: "Creator Blvd: Gespräch mit Maya Lopez", sentence: "Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen." });
    // The other person's name cannot be said: the stand-in, in the title's own language.
    expect(entryWritten(german, "de", { name: "tom@example.test", is: "customer" }).title).toBe("Creator Blvd: Gespräch mit deinem Kunden");
    expect(entryWritten(german, "de", { name: null, is: "host" }).title).toBe("Creator Blvd: Gespräch mit deiner Gastgeberin");
    expect(JSON.stringify(entryWritten(german, "de", { name: "Maya (maya@example.test)", is: "host" }))).not.toContain("@");
  });

  it("a title that still waits for its translation is English whole: the stand-in inside it too", () => {
    const half: EntrySet = { ...german, words: translated(CALENDAR_ENTRY_WORDS, { sentence: [CALENDAR_ENTRY_WORDS.sentence, "Öffne {app}, um dieses Gespräch zu verschieben oder abzusagen."] }) };
    expect(entryWritten(half, "de", { name: null, is: "host" })).toEqual({ title: "Call with your host (Creator Blvd)", sentence: "Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen." });
    expect(entryWritten(half, "de", { name: "tom@example.test", is: "customer" }).title).toBe("Call with your customer (Creator Blvd)");
    // On a test server a waiting sentence stands between marks: still English inside.
    const marked: EntrySet = { ...german, words: translated(CALENDAR_ENTRY_WORDS, {}, true) };
    expect(entryWritten(marked, "de", { name: null, is: "customer" }).title).toBe("‹Call with your customer (Creator Blvd)›");
  });

  it("a name that is a function is asked in the language of the title it goes into, and is still never an address", () => {
    const asked: string[] = [];
    const name = (inside: string) => {
      asked.push(inside);
      return inside === "de" ? "die Gastgeberin" : "the host";
    };
    expect(entryWritten(german, "de", { name, is: "host" }).title).toBe("Creator Blvd: Gespräch mit die Gastgeberin");
    expect(entryWritten(ENGLISH_ENTRY, "en", { name, is: "host" }).title).toBe("Call with the host (Creator Blvd)");
    const waiting: EntrySet = { ...german, words: CALENDAR_ENTRY_WORDS };
    expect(entryWritten(waiting, "de", { name, is: "host" }).title).toBe("Call with the host (Creator Blvd)");
    expect(asked).toEqual(["de", "en", "en"]);
    expect(entryWritten(german, "de", { name: () => "tom@example.test", is: "customer" }).title).toBe("Creator Blvd: Gespräch mit deinem Kunden");
  });
});

describe("an entry written for a German person, on every way a call reaches a calendar", () => {
  const forGerman = entryWritten(german, "de", { name: "Maya Lopez", is: "host" });
  const forEnglish = entryWritten(ENGLISH_ENTRY, "en", { name: "Maya Lopez", is: "host" });
  const entry = (written: { title: string; sentence: string }): CalendarEntry => ({ uid: calendarUid(CALL, "customer"), count: 0, ...written, startsAt, endsAt, page: PAGE });
  const invitation = (written: { title: string; sentence: string }, more: { kind?: "invitation" | "cancellation"; count?: number } = {}) =>
    calendarFile({ kind: more.kind ?? "invitation", ...entry(written), count: more.count ?? 0, to: { name: "Tom Baker", email: "tom@example.test" }, from: "contact@example.test", writtenAt });

  it("the file in an email: the title and the sentence in German, everything else as for anybody", () => {
    const file = invitation(forGerman);
    expect(field(file, "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit Maya Lopez");
    expect(field(file, "DESCRIPTION")).toBe(`DESCRIPTION:Öffne Creator Blvd\\, um dieses Gespräch zu verschieben oder abzusagen.\\n${PAGE}`);
    const english = invitation(forEnglish);
    expect(field(english, "SUMMARY")).toBe("SUMMARY:Call with Maya Lopez (Creator Blvd)");
    expect(field(english, "DESCRIPTION")).toBe(`DESCRIPTION:To move or cancel this call\\, open it on Creator Blvd.\\n${PAGE}`);
    // Only those two lines differ.
    const differing = lines(file).filter((line, place) => line !== lines(english)[place]).map((line) => line.split(":")[0]);
    expect(differing).toEqual(["SUMMARY", "DESCRIPTION"]);
    expect(file).not.toContain("To move or cancel");
    // Still no line longer than 75 bytes, with letters of two bytes in it.
    for (const line of file.split("\r\n")) expect(Buffer.byteLength(line, "utf8"), line).toBeLessThanOrEqual(75);
  });

  it("an entry is found by its number, never by its words: a cancellation in another language takes the same entry out", () => {
    // Invited while their language was German; cancelled after they chose English (or the founder closed German).
    const invited = invitation(forGerman, { count: 1 });
    const cancelled = invitation(forEnglish, { kind: "cancellation", count: 2 });
    expect(field(cancelled, "UID")).toBe(field(invited, "UID"));
    expect(field(cancelled, "UID")).toBe(`UID:call-${CALL}-customer`);
    expect([methodOf(invited), methodOf(cancelled)]).toEqual(["REQUEST", "CANCEL"]);
    expect([field(invited, "SEQUENCE"), field(cancelled, "SEQUENCE")]).toEqual(["SEQUENCE:1", "SEQUENCE:2"]);
    expect(field(cancelled, "SUMMARY")).not.toBe(field(invited, "SUMMARY"));
    // The number holds no word of any language.
    expect(calendarUid(CALL, "host")).toMatch(/^call-[0-9a-f-]+-host$/);
  });

  it('the "Add to calendar" button: its two links and its file say the German words', () => {
    const google = new URL(googleCalendarLink(entry(forGerman))).searchParams;
    expect([google.get("text"), google.get("details")]).toEqual(["Creator Blvd: Gespräch mit Maya Lopez", `Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen.\n${PAGE}`]);
    const outlook = new URL(outlookCalendarLink(entry(forGerman))).searchParams;
    expect([outlook.get("subject"), outlook.get("body")]).toEqual(["Creator Blvd: Gespräch mit Maya Lopez", `Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen.\n${PAGE}`]);
    const file = entryFile(entry(forGerman), writtenAt);
    expect(field(file, "SUMMARY")).toBe("SUMMARY:Creator Blvd: Gespräch mit Maya Lopez");
    expect(field(file, "DESCRIPTION")).toBe(`DESCRIPTION:Öffne Creator Blvd\\, um dieses Gespräch zu verschieben oder abzusagen.\\n${PAGE}`);
    // The same number as an English person's file of the same call.
    expect(field(file, "UID")).toBe(field(entryFile(entry(forEnglish), writtenAt), "UID"));
  });

  it("a connected Google or Outlook calendar, and the list Apple's Calendar subscribes to", () => {
    const sent = googleEntryBody({ id: "abc", ...forGerman, startsAt, endsAt, page: PAGE });
    expect([sent.summary, sent.description]).toEqual(["Creator Blvd: Gespräch mit Maya Lopez", `Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen.\n${PAGE}`]);
    expect(googleEntryBody({ id: "abc", ...forEnglish, startsAt, endsAt, page: PAGE }).description).toBe(`To move or cancel this call, open it on Creator Blvd.\n${PAGE}`);
    const event = microsoftEventBody({ transactionId: "t", ...forGerman, startsAt, endsAt, page: PAGE });
    expect([event.subject, event.body.content]).toEqual(["Creator Blvd: Gespräch mit Maya Lopez", `Öffne Creator Blvd, um dieses Gespräch zu verschieben oder abzusagen.\n${PAGE}`]);
    const list = calendarFeed({ name: "Creator Blvd", writtenAt, events: [entry(forGerman), { ...entry(forEnglish), uid: calendarUid(CALL, "host") }] });
    expect(lines(list).filter((line) => line.startsWith("SUMMARY:") || line.startsWith("DESCRIPTION:"))).toEqual([
      "SUMMARY:Creator Blvd: Gespräch mit Maya Lopez",
      `DESCRIPTION:Öffne Creator Blvd\\, um dieses Gespräch zu verschieben oder abzusagen.\\n${PAGE}`,
      "SUMMARY:Call with Maya Lopez (Creator Blvd)",
      `DESCRIPTION:To move or cancel this call\\, open it on Creator Blvd.\\n${PAGE}`,
    ]);
  });

  it("says nothing about money in either language", () => {
    for (const written of [forGerman, forEnglish]) expect(invitation(written)).not.toMatch(/pay|paid|held|charge|price|\$|refund|card|zahl|preis|karte/i);
  });
});
