import { describe, expect, it } from "vitest";
import { FOLLOW_UP_WORDS } from "./follow-up";
import { aboutLines, callLineSaid, hideSaid, HOME_HOST_WORDS, messageLineSaid, messageToSaid, seeAllRequestsSaid } from "./home-host-words";
import { NOT_LATELY_WORDS } from "./not-lately";
import { markedEnglish } from "./translated";

/**
 * A host's half of Home in her language (plans/171, part 3, piece 3r): the area's English is what the page and
 * the apps said before, to the letter, and a translation may put its blanks in another order.
 */
describe('the area "home-host"', () => {
  it("English is what the page said before, to the letter", () => {
    expect([HOME_HOST_WORDS.earnings, HOME_HOST_WORDS.settings]).toEqual(["Earnings", "Hosting settings"]);
    // "Your page" left the row on 29 December 2026: her address is written out under it.
    expect("page" in HOME_HOST_WORDS).toBe(false);
    expect(HOME_HOST_WORDS.requests).toBe("Requests for me");
    expect(seeAllRequestsSaid(HOME_HOST_WORDS, 12, "en")).toBe("See all 12 requests");
    expect([HOME_HOST_WORDS.followUp, HOME_HOST_WORDS.lately, HOME_HOST_WORDS.message]).toEqual(["Follow up", "Haven't seen lately", "Message"]);
    expect(callLineSaid(HOME_HOST_WORDS, "first", "2026-12-21", "2026-12-23", "en")).toBe("First call Dec\u00a021");
    expect(callLineSaid(HOME_HOST_WORDS, "first", "2026-12-30", "2027-01-02", "en")).toBe("First call Dec\u00a030,\u00a02026");
    expect(callLineSaid(HOME_HOST_WORDS, "last", "2026-11-02", "2026-12-23", "en")).toBe("Last call Nov\u00a02");
    expect(messageToSaid(HOME_HOST_WORDS, "Sam Rivera", "en")).toBe("Message Sam Rivera");
    expect(hideSaid(HOME_HOST_WORDS, "Sam Rivera", "en")).toBe("Take Sam Rivera off this list");
    expect([HOME_HOST_WORDS.aboutLabel, HOME_HOST_WORDS.aboutLead]).toEqual(["About this list", "Suggested people to follow up with:"]);
    expect(aboutLines(HOME_HOST_WORDS, 45, "en")).toEqual(["First call with me in the last week", "No call for more than 45 days, or for longer than is usual for them"]);
    expect(HOME_HOST_WORDS.liftNotKnown).toBe("We could not confirm that. Pull down to see whether you are taking calls.");
  });

  it("a person's box is read out as one sentence: what the page glued from two before", () => {
    const glued = `${FOLLOW_UP_WORDS.message("Sam Rivera")}. ${FOLLOW_UP_WORDS.first("2026-12-21", "2026-12-23")}`;
    expect(messageLineSaid(HOME_HOST_WORDS, "first", "Sam Rivera", "2026-12-21", "2026-12-23", "en")).toBe(glued);
    expect(glued).toBe("Message Sam Rivera. First call Dec\u00a021");
    expect(messageLineSaid(HOME_HOST_WORDS, "last", "Sam Rivera", "2026-11-02", "2026-12-23", "en")).toBe(`${NOT_LATELY_WORDS.message("Sam Rivera")}. ${NOT_LATELY_WORDS.last("2026-11-02", "2026-12-23")}`);
  });

  it("the old names say the area's English", () => {
    expect(FOLLOW_UP_WORDS.title).toBe(HOME_HOST_WORDS.followUp);
    expect(NOT_LATELY_WORDS.title).toBe(HOME_HOST_WORDS.lately);
    expect([FOLLOW_UP_WORDS.button, NOT_LATELY_WORDS.button]).toEqual(["Message", "Message"]);
    expect(FOLLOW_UP_WORDS.about(45)).toEqual(aboutLines(HOME_HOST_WORDS, 45, "en"));
    expect(NOT_LATELY_WORDS.hide("Sam")).toBe(FOLLOW_UP_WORDS.hide("Sam"));
  });

  it("a counted thing is one whole sentence with its plural, in English too", () => {
    expect(seeAllRequestsSaid(HOME_HOST_WORDS, 1, "en")).toBe("See all 1 request");
    expect(aboutLines(HOME_HOST_WORDS, 1, "en")[1]).toBe("No call for more than 1 day, or for longer than is usual for them");
  });

  it("a translation may put the blanks in another order, and then the day is the reader's", () => {
    // A made-up German: the day before the name, the count at the end.
    const german = { ...HOME_HOST_WORDS, first: "Erster Anruf am {day}", messageFirst: "Erster Anruf am {day}: Nachricht an {name}", hide: "Von dieser Liste nehmen: {name}", seeAll: "Alle ansehen ({count, plural, one {# Anfrage} other {# Anfragen}})" } as unknown as typeof HOME_HOST_WORDS;
    expect(callLineSaid(german, "first", "2026-12-21", "2026-12-23", "de")).toMatch(/^Erster Anruf am 21\.\u00a0Dez\.?$/);
    expect(messageLineSaid(german, "first", "Sam", "2026-12-21", "2026-12-23", "de")).toMatch(/^Erster Anruf am 21\.\u00a0Dez\.?: Nachricht an Sam$/);
    expect(hideSaid(german, "Sam", "de")).toBe("Von dieser Liste nehmen: Sam");
    expect(seeAllRequestsSaid(german, 12, "de")).toBe("Alle ansehen (12 Anfragen)");
    expect(seeAllRequestsSaid(german, 1, "de")).toBe("Alle ansehen (1 Anfrage)");
  });

  it("a sentence that still waits for its translation keeps its English day", () => {
    const waiting = { ...HOME_HOST_WORDS, first: markedEnglish(HOME_HOST_WORDS.first), messageLast: markedEnglish(HOME_HOST_WORDS.messageLast) } as unknown as typeof HOME_HOST_WORDS;
    expect(callLineSaid(waiting, "first", "2026-12-21", "2026-12-23", "de")).toBe("First call Dec\u00a021");
    expect(messageLineSaid(waiting, "last", "Sam", "2026-11-02", "2026-12-23", "de")).toBe("Message Sam. Last call Nov\u00a02");
  });

  it("a name is put in as the letters it is", () => {
    expect(hideSaid(HOME_HOST_WORDS, "{day} <b>Sam</b>", "en")).toBe("Take {day} <b>Sam</b> off this list");
  });

  it("holds sentences only, and none of the words the phone stores do not allow", () => {
    for (const [key, sentence] of Object.entries(HOME_HOST_WORDS)) expect(typeof sentence, key).toBe("string");
    const all = Object.values(HOME_HOST_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat", "member"]) expect(all).not.toContain(word);
    // The founder's rule for Home: a heading says what a thing is, never what the host is to do.
    for (const heading of [HOME_HOST_WORDS.requests, HOME_HOST_WORDS.lately]) expect(heading.toLowerCase()).not.toMatch(/^(answer|say|send|call|write)\b/);
  });
});
