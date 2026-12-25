import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only the sentences and the kind of refusal are tried here: the steps themselves ask the database, and the check scripts cover them.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import { isRefusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { AREAS, type Area } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { CalendarError } from "./calendar";
import { INVITE_REFUSALS } from "./invite-refusals";
import { INVITE } from "./proposal-rules";
import { INVITE_WORDS } from "./proposal-words";
import { WAITING_WORDS } from "./waiting-words";

const source = (path: string) => readFileSync(path, "utf8");
const NO = INVITE_REFUSALS;

// A made-up translation, only to show that a refusal's number goes where another language puts it. No translation file is read.
const GERMAN = translated(INVITE_REFUSALS, {
  tooMany: [NO.tooMany, "Warte auf eine Antwort oder nimm eine zurück: mehr als {most, plural, one {# Einladung} other {# Einladungen}} können nicht offen sein."],
});

describe("what proposing and inviting are refused with (plans/171, part 3, piece 3o)", () => {
  it("each sentence reads in English as it was thrown before", () => {
    expect(INVITE_REFUSALS).toEqual({
      zoneChanged: "Your calendar's time zone has changed since this page was opened. Nothing was proposed. Check the time and propose it again.",
      notInvitable: "This person can no longer be invited.",
      tooMany: "You can have {most, plural, one {# invitation} other {# invitations}} open at a time. Wait for an answer, or take one back.",
      tooLittle: "That would leave too little time for your members. Nothing was saved.",
    });
  });

  it("with its number filled, the sentence is the one a host read before, to the letter", () => {
    expect(new CalendarError(NO.tooMany, { most: INVITE.openAtMost }).message).toBe("You can have 10 invitations open at a time. Wait for an answer, or take one back.");
    expect(say(NO.tooMany, { most: 1 }, "en")).toBe("You can have 1 invitation open at a time. Wait for an answer, or take one back.");
    // The English forms kept for the check scripts and for a kept time (piece 3n) are these sentences.
    expect(INVITE_WORDS.tooMany).toBe(new CalendarError(NO.tooMany, { most: INVITE.openAtMost }).message);
    expect(INVITE_WORDS.notInvitable).toBe(NO.notInvitable);
    expect(WAITING_WORDS.proposeZoneChanged).toBe(NO.zoneChanged);
  });

  it("a refusal knows its sentence, and another language puts the number in its own place", () => {
    const many = new CalendarError(NO.tooMany, { most: 10 });
    expect(isRefusal(many, NO.tooMany)).toBe(true);
    expect(isRefusal(many, NO.notInvitable)).toBe(false);
    expect(refusalSaid(many, "en")).toBe(many.message);
    expect(say(GERMAN.tooMany as string, many.values, "de")).toBe("Warte auf eine Antwort oder nimm eine zurück: mehr als 10 Einladungen können nicht offen sein.");
    // The time zone that changed under the form is told apart by the refusal, never by its finished text: also when
    // it was thrown by a kept time's own step, as the same English sentence.
    expect(isRefusal(new CalendarError(WAITING_WORDS.proposeZoneChanged), NO.zoneChanged)).toBe(true);
    expect(isRefusal(new CalendarError(NO.notInvitable), NO.zoneChanged)).toBe(false);
    // A sentence nobody has translated is said in English, whole.
    expect(GERMAN.tooLittle).toBe(NO.tooLittle);
  });

  it("it is an area made for refusals, said by the server only", () => {
    expect(refusalAreas()).toContain("invite-refusals");
    expect(AREAS["invite-refusals"]).toBe(INVITE_REFUSALS);
    for (const [name, words] of Object.entries(INVITE_REFUSALS)) expect(typeof words, name).toBe("string");
    // Until a round of translating, a reader of another language is shown the English sentence, whole.
    expect(refusalSaid(new CalendarError(NO.tooMany, { most: 10 }), "de")).toBe("You can have 10 invitations open at a time. Wait for an answer, or take one back.");
    expect(refusalSaid(new CalendarError(NO.tooLittle), "fr")).toBe(NO.tooLittle);
    // The phone apps are sent these sentences: they do not carry the area.
    expect(source("mobile/src/lib/words.ts")).not.toContain("invite-refusals");
  });

  it("a sentence stands once: none of them is in another area", () => {
    const others = (Object.keys(AREAS) as Area[]).filter((area) => area !== "invite-refusals");
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    expect(sentencesOf(INVITE_REFUSALS).map((one) => one.english).filter((english) => elsewhere.has(english))).toEqual([]);
  });

  it("the steps throw the area's entries, and the website's step tells the changed time zone by its refusal", () => {
    const proposals = source("src/lib/booking/proposals.ts");
    expect(proposals).toContain("new CalendarError(INVITE_REFUSALS.tooMany, { most: INVITE.openAtMost })");
    expect(proposals).toContain("new CalendarError(INVITE_REFUSALS.zoneChanged)");
    expect(proposals).not.toContain("INVITE_WORDS.notInvitable");
    expect(source("src/lib/membership/add-time-invite.ts")).toContain("new CalendarError(INVITE_REFUSALS.tooLittle)");
    const actions = source("src/app/bookings/[id]/actions.ts");
    expect(actions).toContain("isRefusal(error, INVITE_REFUSALS.zoneChanged)");
    expect(actions).not.toContain("error.message ===");
  });
});
