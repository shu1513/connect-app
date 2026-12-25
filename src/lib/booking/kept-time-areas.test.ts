import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The files read here also read the database; these tests ask it nothing.
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
vi.mock("server-only", () => ({}));

import { HOURS_GRID_WORDS } from "@/lib/home/hours-grid-words";
import { isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { KEPT_TIME_WORDS } from "@/lib/home/kept-time-words";
import { AREAS, type Area } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { CalendarError, dayInZone, inZone } from "./calendar";
import { KEPT_TIME_REFUSALS, lengthGoneOf, lengthGoneSaid } from "./kept-refusals";
import { keepSaidFor, keptCardSaid, keptDaySaid, keptHintsSaid, keptListSaid, keptPersonSaid, keptStartSaid, keptWhenSaid } from "./kept-said";
import { KEPT_WORDS } from "./kept-words";
import { KEPT, KEPT_LEAD_MINUTES, lengthWords, PROPOSAL_HOURS } from "./rules";

const read = (path: string) => readFileSync(path, "utf8");

/**
 * A time a host keeps for one person, in her language (plans/171, part 3, piece 3n): what she reads is the area
 * "kept-time", what a step is refused with is the area "kept-time-refusals", and the English of both is what it
 * was, to the letter.
 */
describe("a kept time's refusals", () => {
  it("English is what it was, to the letter, numbers and names filled in", () => {
    expect(say(KEPT_TIME_REFUSALS.tooSoon, { minutes: 10 }, "en")).toBe("That is too soon for the time to be booked. A time you keep must start at least 10 minutes from now.");
    expect(say(KEPT_TIME_REFUSALS.tooFar, { days: KEPT.daysAhead }, "en")).toBe(`A time can be kept up to ${KEPT.daysAhead} days ahead.`);
    expect(say(KEPT_TIME_REFUSALS.tooMany, { most: KEPT.perHost }, "en")).toBe(`You are already keeping ${KEPT.perHost} times. Remove one first.`);
    expect(say(KEPT_TIME_REFUSALS.tooManyForOne, { most: KEPT.perPerson, name: "Sam" }, "en")).toBe(`You are already keeping ${KEPT.perPerson} times for Sam. Remove one first.`);
    for (const minutes of [5, 30, 45, 60, 90, 120, 135, 360]) expect(lengthGoneSaid(minutes, "en"), String(minutes)).toBe(`You no longer offer calls of ${lengthWords(minutes)}, so a time cannot be proposed for this request.`);
    expect(KEPT_TIME_REFUSALS.taken).toBe("You are already taken at that time: by a call, your break after one, a request of your own, or another time you are keeping.");
    expect(KEPT_TIME_REFUSALS.notThere).toBe("That kept time can no longer be removed: it was booked or removed already, or its start has passed.");
    expect(KEPT_TIME_REFUSALS.proposeSameStart).toBe("That is the time they asked for. Accept the request.");
  });

  it("the old names say the same English, so the screens and the checks that still read them say what they said", () => {
    expect(KEPT_WORDS.tooSoon(KEPT_LEAD_MINUTES)).toBe(say(KEPT_TIME_REFUSALS.tooSoon, { minutes: KEPT_LEAD_MINUTES }, "en"));
    expect(KEPT_WORDS.tooFar).toBe("A time can be kept up to 90 days ahead.");
    expect(KEPT_WORDS.tooMany).toBe("You are already keeping 10 times. Remove one first.");
    expect(KEPT_WORDS.tooManyForOne("Sam")).toBe("You are already keeping 2 times for Sam. Remove one first.");
    expect(KEPT_WORDS.proposeLengthGone(90)).toBe("You no longer offer calls of 1 hour 30 minutes, so a time cannot be proposed for this request.");
    expect(KEPT_WORDS.proposeHint).toBe(`Their request for this time ends at once, and they are told. The time you choose is kept for them for up to ${PROPOSAL_HOURS} hours: if they book it, the call is fixed without another step from you.`);
    expect(KEPT_WORDS.cardLine(1, "Dec 2, 2026")).toBe("1 call with you · last call Dec 2, 2026");
    expect(KEPT_WORDS.line("Thu, Dec 3, 2026, 8:00 PM", 45, "Sam")).toBe("Thu, Dec 3, 2026, 8:00 PM, 45 minutes, for Sam");
    expect(KEPT_WORDS.start("America/Los_Angeles")).toBe("Start (America/Los Angeles)");
    for (const key of ["title", "words", "noPeople", "person", "choose", "noCard", "notSent", "gridHow", "gridHowPhone", "keyShut", "keyBlock", "keyAsked", "keep", "listTitle", "kept", "removed"] as const) expect(KEPT_WORDS[key], key).toBe(KEPT_TIME_WORDS[key]);
    // "Busy" beside the grey of the key is the word of the calendar of her hours (the area "hours-grid"): it stands once, there.
    expect(KEPT_WORDS.keyTaken).toBe(HOURS_GRID_WORDS.busy);
    expect(KEPT_WORDS.keyTaken).toBe("Busy");
    for (const key of ["notYourself", "notThisPerson", "noStart", "cannotBeBooked", "notALength", "taken", "notThere", "proposeNotWaiting", "proposeNotNow", "proposeSameStart", "proposeNotActive", "proposeNoLonger"] as const) expect(KEPT_WORDS[key], key).toBe(KEPT_TIME_REFUSALS[key]);
  });

  it("a refusal thrown from the area knows its sentence, and is said in the reader's language", () => {
    const soon = new CalendarError(KEPT_TIME_REFUSALS.tooSoon, { minutes: 10 });
    expect(soon.message).toBe(KEPT_WORDS.tooSoon(10));
    expect(isRefusal(soon, KEPT_TIME_REFUSALS.tooSoon)).toBe(true);
    expect(isRefusal(soon, KEPT_TIME_REFUSALS.tooFar)).toBe(false);
    expect(refusalSaid(soon, "en")).toBe(soon.message);
    // One thrown from an old name (a screen that is not moved yet) is the same sentence of the area.
    expect(isRefusal(new CalendarError(KEPT_WORDS.proposeSameStart), KEPT_TIME_REFUSALS.proposeSameStart)).toBe(true);
    const gone = lengthGoneOf(90);
    const error = new CalendarError(gone.sentence, gone.values);
    expect(error.message).toBe(KEPT_WORDS.proposeLengthGone(90));
    expect(isRefusal(error, KEPT_TIME_REFUSALS.proposeLengthGoneBoth)).toBe(true);
    // A made-up translation with the name first: the values travel with the refusal.
    const german = { ...KEPT_TIME_REFUSALS, tooManyForOne: "Für {name} hältst du schon {most, plural, one {# Zeit} other {# Zeiten}} frei. Entferne zuerst eine." };
    const many = new CalendarError(KEPT_TIME_REFUSALS.tooManyForOne, { most: 2, name: "Sam" });
    expect(say(german.tooManyForOne, many.values, "de")).toBe("Für Sam hältst du schon 2 Zeiten frei. Entferne zuerst eine.");
    expect(lengthGoneSaid(60, "de", { ...KEPT_TIME_REFUSALS, proposeLengthGoneHours: "Anrufe von {hours, plural, one {# Stunde} other {# Stunden}} bietest du nicht mehr an." } as unknown as typeof KEPT_TIME_REFUSALS)).toBe("Anrufe von 1 Stunde bietest du nicht mehr an.");
  });

  it("the step that keeps a time throws them from the area, and the page and the door say them as themselves", () => {
    const step = read("src/lib/booking/kept-times.ts");
    for (const key of ["notYourself", "notThisPerson", "noStart", "cannotBeBooked", "notALength", "tooSoon", "tooFar", "taken", "tooMany", "tooManyForOne", "notThere", "proposeNotWaiting", "proposeNotNow", "proposeSameStart", "proposeNotActive", "proposeNoLonger"]) expect(step, key).toContain(`new CalendarError(KEPT_TIME_REFUSALS.${key}`);
    expect(step).toContain("lengthGoneOf(request.lengthMinutes)");
    // The messages to the person are written in THAT person's language since part 5 (piece 5c), from the areas
    // "times-email" and "times-email-terms": nothing is read from the old English file there any more.
    expect(step).not.toMatch(/KEPT_WORDS/);
    expect(step).toContain("const language = await receiverLanguages(tx).of(to);");
    expect(step).toContain("timesEmailFor(to, language)");
    const actions = read("src/app/host/calendar/actions.ts");
    // (One writer for every step of the page: a refusal said as itself, anything else the page's "Something went wrong", both in the reader's language.)
    expect(actions).toContain("if (error instanceof CalendarError) return refusalSaid(refusedFor(error, language), language);");
    expect(actions).toContain("notice = problem(error, language);");
    expect(actions).not.toContain("problem(error)");
    for (const key of ["kept", "removed"]) expect(actions, key).toContain(`words(language, "kept-time").${key}`);
    for (const key of ["signedOut", "otherAccount", "kept"]) expect(actions, key).toContain(`said.${key}`);
    expect(read("src/app/api/app/hosting/calendar/[step]/route.ts")).toContain('refuseWith("not_valid", refusedFor(error, asked.language), asked.language)');
    // "Propose another time" with several times throws the same sentences from the area, the lost length with its values, never a finished English text.
    const several = read("src/lib/booking/proposals.ts");
    expect(several).toContain("const gone = lengthGoneOf(request.lengthMinutes);");
    expect(several).toContain("throw new CalendarError(gone.sentence, gone.values);");
    expect(several).not.toMatch(/KEPT_WORDS/);
    // The apps' door says each in the asker's language: a caught refusal as itself, and the week that cannot be shown by the area's own sentence.
    const door = read("src/app/api/app/bookings/[id]/[step]/route.ts");
    expect(door).toContain('return error instanceof CalendarError ? refuseWith("not_valid", error, language) : refuse("not_valid", hers.wentWrong);');
    expect(door).toContain('const refusals = words(language, "kept-time-refusals");');
    expect(door).toContain('refuse("not_valid", booking.source === "now" ? refusals.proposeNotNow : refusals.proposeNotWaiting)');
    expect(door).not.toMatch(/KEPT_WORDS/);
    expect([KEPT_TIME_REFUSALS.proposeNotNow, KEPT_TIME_REFUSALS.proposeNotWaiting]).toEqual([KEPT_WORDS.proposeNotNow, KEPT_WORDS.proposeNotWaiting]);
  });
});

describe("the areas of a kept time", () => {
  it("are listed, each object once, and no refusal of them stands in another area of refusals", () => {
    expect(AREAS["kept-time"]).toBe(KEPT_TIME_WORDS);
    expect(AREAS["kept-time-refusals"]).toBe(KEPT_TIME_REFUSALS);
    const mine = new Set<string>(Object.values(KEPT_TIME_REFUSALS));
    for (const area of (Object.keys(AREAS) as Area[]).filter((name) => name.endsWith("-refusals") && name !== "kept-time-refusals")) {
      const others = JSON.stringify(AREAS[area]);
      for (const sentence of mine) expect(others.includes(JSON.stringify(sentence)), `${area}: ${sentence}`).toBe(false);
    }
    for (const [key, sentence] of Object.entries(KEPT_TIME_REFUSALS)) expect(typeof sentence, key).toBe("string");
  });

  it("the page, its form and the apps' door read the area, and say none of these sentences themselves", () => {
    const part = read("src/app/host/calendar/kept-part.tsx");
    expect(part).toContain('words(language, "kept-time")');
    for (const key of ["title", "words", "noPeople", "listTitle"]) expect(part, key).toContain(`said.${key}`);
    expect(read("src/app/host/calendar/page.tsx")).toContain("<KeptPart ");
    const form = read("src/components/keep-time.tsx");
    for (const key of ["person", "choose", "noCard", "keep", "notSent"]) expect(form, key).toContain(`words.${key}`);
    expect(form).toContain("chosenSaid(words, begun,");
    const door = read("src/lib/app-door/calendar.ts");
    for (const key of ["title", "words", "noPeople", "person", "keep", "listTitle"]) expect(door, key).toContain(`keptSaid.${key}`);
    // None of them reads the old English names any more.
    for (const source of [part, form, read("src/components/pick-week.tsx"), door, read("src/app/host/calendar/page.tsx"), read("src/app/host/calendar/actions.ts")]) expect(source).not.toContain("KEPT_WORDS");
    // In the apps: what the screen says by itself comes from the app's areas.
    const screen = read("mobile/src/app/hosting/calendar.tsx");
    for (const used of ['useWords("kept-time")', "keptSaid.forNobody", "keptSaid.forPerson", "keptSaid.choosePerson", "keptSaid.removeOne", "keptSaid.removeSure", "app.closeList", "app.notNow"]) expect(screen, used).toContain(used);
    const week = read("mobile/src/hosting/keep-week.tsx");
    for (const used of ['useWords("kept-time")', 'useWords("home-calendar")', "arrows.threeBefore", "arrows.threeAfter", "chosenSaid(said, begun,"]) expect(week, used).toContain(used);
    for (const gone of ["The three days before", "not chosen yet", "This time will no longer be kept"]) expect(`${screen.slice(screen.indexOf("page.kept.title"))} ${week}`.split("page.off").join(""), gone).not.toContain(gone);
  });
});

describe("a kept time's lines, filled on the server", () => {
  const zone = "America/New_York";
  const moment = new Date("2026-12-04T01:00:00Z");

  it("English is what the page and the door wrote before, to the letter", () => {
    expect(keptWhenSaid(zone, moment, "en")).toBe(inZone(zone, moment));
    expect(keptDaySaid(zone, moment, "en")).toBe(dayInZone(zone, moment));
    expect(keptDaySaid(zone, moment, "en")).toBe("Dec 3, 2026");
    expect(keptPersonSaid("en", zone, { name: "Sam Lee", lastCallAt: moment })).toBe(KEPT_WORDS.personLine("Sam Lee", dayInZone(zone, moment)));
    expect(keptCardSaid("en", zone, { calls: 2, lastCallAt: moment })).toBe(KEPT_WORDS.cardLine(2, dayInZone(zone, moment)));
    expect(keptListSaid("en", zone, { startsAt: moment, lengthMinutes: 90, name: "Sam" })).toBe(KEPT_WORDS.line(inZone(zone, moment), 90, "Sam"));
    expect(keptStartSaid("en", "America/Los_Angeles")).toBe(KEPT_WORDS.start("America/Los_Angeles"));
    expect(keptHintsSaid("en", { minutes: 10 })).toEqual({ taken: KEPT_WORDS.taken, tooSoon: KEPT_WORDS.tooSoon(10), tooFar: KEPT_WORDS.tooFar });
    // A host who cannot be booked is told no "too soon".
    expect(keptHintsSaid("en", null).tooSoon).toBeNull();
    const said = keepSaidFor("en", { minutes: 10 });
    expect(said.words).toBe(KEPT_TIME_WORDS);
    expect(said.length).toBe("Length");
  });

  it("a reader of another language is written the same moment their own way", () => {
    expect(keptWhenSaid(zone, moment, "de")).toContain("2026");
    expect(keptWhenSaid(zone, moment, "de")).not.toBe(inZone(zone, moment));
    expect(keptDaySaid(zone, moment, "de")).toMatch(/3\. Dez\.? 2026/);
  });
});
