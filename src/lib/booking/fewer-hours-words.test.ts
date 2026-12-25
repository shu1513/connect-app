import { markedEnglish } from "@/lib/home/translated";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The files read here also read the database; these tests ask it nothing.
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
vi.mock("server-only", () => ({}));

import { isRefusal } from "@/lib/home/refusal";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { LIST_WORDS } from "@/lib/home/list-words";
import { sentencesOf } from "@/lib/home/translated";
import { TIME_WORDS } from "@/lib/home/time-words";
import { timeWords } from "@/lib/membership/rules";
import { AREAS, type Area } from "@/words/areas";
import { CalendarError } from "./calendar";
import { CUT_WORDS } from "./calendar-words";
import {
  CUT_ENGLISH,
  cutChangeSaid,
  cutInvitationsSaid,
  cutLeavingSaid,
  cutMemberSaid,
  cutMoreOffersSaid,
  cutNeededSaid,
  cutOpenOfferSaid,
  cutOwedSaid,
  cutSetChangeSaid,
  cutLessTimeSaid,
  cutTimeSaid,
  FEWER_HOURS_REFUSALS,
  FEWER_HOURS_TERMS,
  FEWER_HOURS_WORDS,
  lessHalves,
  type CutSaid,
} from "./fewer-hours-words";

const read = (path: string) => readFileSync(path, "utf8");

/**
 * "Fewer hours: what happens to my members" in a person's language (plans/171, part 3, piece 3n): three areas,
 * whose English is what the step said before, to the letter.
 */
describe('the step "Fewer hours"', () => {
  it("its frame is what it was, to the letter", () => {
    expect(FEWER_HOURS_WORDS.title).toBe("Fewer hours: what happens to my members");
    expect(FEWER_HOURS_WORDS.heading).toBe("Choose for each member");
    expect(FEWER_HOURS_WORDS.allFit).toBe("Everyone still fits. You can keep them all.");
    expect(FEWER_HOURS_WORDS.notAllFit).toBe('Your newest members start on "Pause". Change it as you like. The members you keep must fit in your new hours.');
    expect(FEWER_HOURS_WORDS.nothingForMembers).toBe("All your members still fit. Nothing changes for them.");
    expect(FEWER_HOURS_WORDS.noMembers).toBe("No member would get a next month, so there is nothing to choose.");
    expect([FEWER_HOURS_WORDS.keep, FEWER_HOURS_WORDS.pauseNow, FEWER_HOURS_WORDS.pauseLater]).toEqual(["Keep", "Pause now", "Pause after this month"]);
    expect([FEWER_HOURS_WORDS.save, FEWER_HOURS_WORDS.savePlain, FEWER_HOURS_WORDS.cancel]).toEqual(["Save the new hours and these choices", "Save the new hours", "Do not change anything"]);
    expect(FEWER_HOURS_WORDS.smaller).toBe("The smaller time to offer");
    expect([FEWER_HOURS_WORDS.someone, FEWER_HOURS_WORDS.aMember, FEWER_HOURS_WORDS.aMemberFirst]).toEqual(["someone", "a member", "A member"]);
  });

  it("what a choice does (the area that ends in \"-terms\") is what it was, to the letter", () => {
    expect(FEWER_HOURS_TERMS.openPayment).toBe("Their next payment is still open. Pausing cancels it and pauses them at once.");
    expect(FEWER_HOURS_TERMS.after).toEqual([
      "Pause: they are told by email and keep the month they paid for. They can resume when there is room.",
      'Offer less time: they get an email to accept or say "No thanks". With "No thanks" or no answer, they are paused when their month ends. You cannot undo a "No thanks".',
      "You can undo a pause or cancel an unanswered offer in your member list, while their month runs and there is room.",
    ]);
    // One sentence with a mark where the list of smaller times stands; the screens are handed its two halves, as before.
    expect(lessHalves(FEWER_HOURS_TERMS.lessTime)).toEqual({ label: "Offer less time:", tail: "a month, at their price" });
    expect(cutOwedSaid(CUT_ENGLISH, 90)).toBe("Months already paid for do not change: this month you still owe 1 hour 30 minutes.");
    expect(cutOpenOfferSaid(CUT_ENGLISH, 30)).toBe('Has an open offer of 30 minutes a month. "Keep" leaves it open. "Pause" cancels it.');
    expect(cutInvitationsSaid(CUT_ENGLISH, 1, ["Ben"])).toBe("1 open invitation no longer fits and would be taken back: Ben. They would be told.");
    expect(cutInvitationsSaid(CUT_ENGLISH, 2, ["Ben", "Ann"])).toBe("2 open invitations no longer fit and would be taken back: Ben, Ann. They would be told.");
    expect(cutInvitationsSaid(CUT_ENGLISH, 3, ["Ben", "Ann", "someone"])).toBe("3 open invitations no longer fit and would be taken back: Ben, Ann, someone. They would be told.");
    expect(cutInvitationsSaid(CUT_ENGLISH, 2, [])).toBe("2 open invitations no longer fit and would be taken back. They would be told.");
    expect(cutMoreOffersSaid(CUT_ENGLISH, 1, ["Ben"])).toBe("1 offer of more time no longer fits and would be cancelled: Ben.");
    expect(cutMoreOffersSaid(CUT_ENGLISH, 2, ["Ben", "a member"])).toBe("2 offers of more time no longer fit and would be cancelled: Ben, a member.");
    expect(cutMoreOffersSaid(CUT_ENGLISH, 2, [])).toBe("2 offers of more time no longer fit and would be cancelled.");
  });

  it("what changes in her hours, and the lines about her members, are what they were", () => {
    expect(cutChangeSaid(CUT_ENGLISH, { weekday: 2, startMinute: 600, endMinute: 720 }, undefined)).toBe("The change: Tuesday, 10:00 AM to 12:00 PM is removed.");
    expect(cutChangeSaid(CUT_ENGLISH, { weekday: 2, startMinute: 600, endMinute: 720 }, { weekday: 3, from: "10:00", to: "00:00", membersOnly: true })).toBe("The change: Tuesday, 10:00 AM to 12:00 PM becomes Wednesday, 10:00 AM to midnight (members only).");
    expect(cutChangeSaid(CUT_ENGLISH, { weekday: 7, startMinute: 1110, endMinute: 1440 }, { weekday: 1, from: "18:30", to: "20:00" })).toBe("The change: Sunday, 6:30 PM to midnight becomes Monday, 6:30 PM to 8:00 PM.");
    // A day that is no day of the week stays the question mark it was.
    expect(cutChangeSaid(CUT_ENGLISH, { weekday: 2, startMinute: 600, endMinute: 720 }, { weekday: 9, from: "10:00", to: "11:00" })).toBe("The change: Tuesday, 10:00 AM to 12:00 PM becomes ?, 10:00 AM to 11:00 AM.");
    expect(cutSetChangeSaid(CUT_ENGLISH, [{ weekday: 1, startMinute: 540, endMinute: 720 }], [])).toBe("The change to your usual week: Monday, 9:00 AM to 12:00 PM is removed.");
    expect(
      cutSetChangeSaid(
        CUT_ENGLISH,
        [{ weekday: 1, startMinute: 540, endMinute: 720 }],
        [
          { weekday: 1, startMinute: 600, endMinute: 720 },
          { weekday: 2, startMinute: 600, endMinute: 660 },
        ],
      ),
    ).toBe("The change to your usual week: Monday, 9:00 AM to 12:00 PM is removed; Monday, 10:00 AM to 12:00 PM is added; Tuesday, 10:00 AM to 11:00 AM is added.");
    expect(cutNeededSaid(CUT_ENGLISH, 120, 60)).toBe("Your members need 2 hours a month. Your new hours give 1 hour.");
    expect(cutNeededSaid(CUT_ENGLISH, 90, 0)).toBe("Your members need 1 hour 30 minutes a month. Your new hours give 0 minutes.");
    expect(cutLeavingSaid(CUT_ENGLISH, 1)).toBe("1 member is already leaving and needs no choice.");
    expect(cutLeavingSaid(CUT_ENGLISH, 3)).toBe("3 members are already leaving and need no choice.");
    expect(cutMemberSaid(CUT_ENGLISH, "Ben", 60)).toBe("Ben: 1 hour a month");
    expect(cutMemberSaid(CUT_ENGLISH, "A member", 150)).toBe("A member: 2 hours 30 minutes a month");
    // A length that stands alone in the list of smaller times: what `timeWords` wrote, for every length a membership can have.
    for (const minutes of [15, 30, 45, 60, 75, 90, 120, 150, 600]) expect(cutTimeSaid(CUT_ENGLISH, minutes), String(minutes)).toBe(timeWords(minutes));
  });

  it("a translation may put the blanks in another order, and then days, hours and lengths are the reader's", () => {
    // A made-up German: the day last, the new hours first.
    const german = {
      words: {
        ...FEWER_HOURS_WORDS,
        changeRemoved: "Entfällt: {from} bis {to}, {day}.",
        needed: "Deine neuen Zeiten geben {given}. Deine Mitglieder brauchen {needed} im Monat.",
        member: "{time} im Monat: {name}",
      },
      terms: { ...FEWER_HOURS_TERMS, lessTime: "<time></time> im Monat anbieten, zu ihrem Preis", invitationsNamed: "{names}: {count, plural, one {# offene Einladung passt nicht mehr.} other {# offene Einladungen passen nicht mehr.}}" },
      time: { ...TIME_WORDS, midnight: "Mitternacht" },
      lengths: { ...LENGTH_WORDS, minutes: "{minutes, plural, one {# Minute} other {# Minuten}}", hours: "{hours, plural, one {# Stunde} other {# Stunden}}" },
      names: { two: "{first} und {second}", start: LIST_WORDS.start, middle: LIST_WORDS.middle, end: "{first} und {last}" },
      language: "de",
    } as unknown as CutSaid;
    expect(cutChangeSaid(german, { weekday: 2, startMinute: 600, endMinute: 1440 }, undefined)).toBe("Entfällt: 10:00 bis Mitternacht, Dienstag.");
    expect(cutNeededSaid(german, 120, 60)).toBe("Deine neuen Zeiten geben 1 Stunde. Deine Mitglieder brauchen 2 Stunden im Monat.");
    expect(cutMemberSaid(german, "Ben", 30)).toBe("30 Minuten im Monat: Ben");
    expect(cutInvitationsSaid(german, 2, ["Ben", "Ann"])).toBe("Ben und Ann: 2 offene Einladungen passen nicht mehr.");
    expect(cutInvitationsSaid(german, 3, ["Ben", "Ann", "Leo"])).toBe("Ben, Ann und Leo: 3 offene Einladungen passen nicht mehr.");
    // The time stands first: nothing before the list, everything after it.
    expect(lessHalves(german.terms.lessTime)).toEqual({ label: "", tail: "im Monat anbieten, zu ihrem Preis" });
    expect(cutTimeSaid(german, 60)).toBe("1 Stunde");
    // A sentence that still waits (it is the English) keeps its English day, hours and lengths, also for a German reader.
    expect(cutChangeSaid(german, { weekday: 2, startMinute: 600, endMinute: 720 }, { weekday: 3, from: "10:00", to: "00:00" })).toBe("The change: Tuesday, 10:00 AM to 12:00 PM becomes Wednesday, 10:00 AM to midnight.");
    expect(cutOwedSaid(german, 90)).toBe("Months already paid for do not change: this month you still owe 1 hour 30 minutes.");
    // The smaller time INSIDE "Offer less time: … a month" follows that sentence; here it is translated.
    expect(cutLessTimeSaid(german, 60)).toBe("1 Stunde");
    // While the agreed sentences wait, what stands inside them stays English: the smaller time, and the way names are joined.
    // (A waiting sentence is handed out as `markedEnglish` writes it: its plural counts the English way.)
    const termsWait = { ...german, terms: { ...FEWER_HOURS_TERMS, invitationsNamed: markedEnglish(FEWER_HOURS_TERMS.invitationsNamed), moreOffersNamed: markedEnglish(FEWER_HOURS_TERMS.moreOffersNamed) } as unknown as typeof FEWER_HOURS_TERMS };
    expect(cutLessTimeSaid(termsWait, 60)).toBe("1 hour");
    expect(cutInvitationsSaid(termsWait, 2, ["Ben", "Ann"])).toBe(cutInvitationsSaid(CUT_ENGLISH, 2, ["Ben", "Ann"]));
    expect(cutMoreOffersSaid(termsWait, 3, ["Ben", "Ann", "Leo"])).toBe(cutMoreOffersSaid(CUT_ENGLISH, 3, ["Ben", "Ann", "Leo"]));
  });

  it("the old names say the same English, for the checks that still read them", () => {
    expect(CUT_WORDS.less).toBe("Offer less time:");
    expect(CUT_WORDS.lessTail).toBe("a month, at their price");
    expect(CUT_WORDS.after).toBe(FEWER_HOURS_TERMS.after);
    expect(CUT_WORDS.notShorter).toBe(FEWER_HOURS_REFUSALS.notShorter);
  });

  it("the areas are listed; the refusal is a refusal of its own area only; nothing here is a word the phone stores do not allow", () => {
    expect(AREAS["fewer-hours"]).toBe(FEWER_HOURS_WORDS);
    expect(AREAS["fewer-hours-terms"]).toBe(FEWER_HOURS_TERMS);
    expect(AREAS["fewer-hours-refusals"]).toBe(FEWER_HOURS_REFUSALS);
    const refused = new CalendarError(FEWER_HOURS_REFUSALS.notShorter);
    expect(refused.message).toBe('This change does not make your week shorter, so there is nothing to choose for your members. Nothing was changed. You can make it on "Available hours".');
    expect(isRefusal(refused, FEWER_HOURS_REFUSALS.notShorter)).toBe(true);
    for (const area of (Object.keys(AREAS) as Area[]).filter((name) => name.endsWith("-refusals") && name !== "fewer-hours-refusals")) expect(JSON.stringify(AREAS[area]).includes(JSON.stringify(FEWER_HOURS_REFUSALS.notShorter)), area).toBe(false);
    // A sentence stands once: none of these areas says what another area (that is no area of refusals) already says.
    const mine: Area[] = ["fewer-hours", "fewer-hours-terms", "kept-time"];
    const elsewhere = new Set((Object.keys(AREAS) as Area[]).filter((area) => !mine.includes(area) && !area.endsWith("-refusals")).flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)).filter((english) => elsewhere.has(english))).toEqual([]);
    const all = JSON.stringify([FEWER_HOURS_WORDS, FEWER_HOURS_TERMS, FEWER_HOURS_REFUSALS]).toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
    // Only the server says the step: the apps carry none of the three areas, and are sent finished words.
    const apps = read("mobile/src/lib/words.ts");
    for (const name of ["fewer-hours", "FEWER_HOURS"]) expect(apps).not.toContain(name);
    expect(read("src/lib/app-door/calendar.ts")).toContain("new CalendarError(FEWER_HOURS_REFUSALS.notShorter)");
    // The website's page names the list of smaller times from what it was sent.
    expect(read("src/components/hours-grid.tsx")).toContain("aria-label={member.less.named}");
    expect(read("src/lib/booking/cut-answer.ts")).toContain("named: step.smaller");
  });
});
