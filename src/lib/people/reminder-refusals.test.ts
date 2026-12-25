import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHECK_IN_WORDS, REMINDER } from "@/lib/home/check-in";
import { HOME_HOST_WORDS } from "@/lib/home/home-host-words";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { REMINDER_ENGLISH, REMINDER_WORDS } from "@/lib/home/reminder-words";
import { AREAS, type Area } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { REMINDER_REFUSALS } from "./reminder-refusals";
import { reminderSaidIn } from "./reminder-said";

const source = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");

/**
 * What a reminder is refused with, and where a host's half of Home is said (plans/171, part 3, piece 3r): the
 * refusals' English is what the server answered before, to the letter; each knows its sentence; and the page, the
 * door and the apps ask the areas, in the reader's language.
 */
describe('the area "reminder-refusals"', () => {
  it("English is what the server answered before, to the letter", () => {
    expect(REMINDER_REFUSALS.wentWrong).toBe("Something went wrong. Please try again.");
    expect(REMINDER_REFUSALS.needsSomething).toBe("Write something or add a person.");
    expect(REMINDER_REFUSALS.notThisDay).toBe("Pick today or a later day.");
    expect(new Refusal(REMINDER_REFUSALS.tooMany, { most: REMINDER.most }).message).toBe("You can have up to 50 reminders.");
    expect(REMINDER_REFUSALS.hostsOnly).toBe("Reminders are for hosts.");
    expect(REMINDER_REFUSALS.notAllowed).toBe("A reminder can only be about someone you have had a call with.");
    expect(REMINDER_REFUSALS.signedOut).toBe("You are not signed in any more. Sign in again, and set it then.");
    // The three the box says itself before anything is sent are the same words.
    expect([REMINDER_REFUSALS.needsSomething, REMINDER_REFUSALS.notThisDay, REMINDER_REFUSALS.wentWrong]).toEqual([REMINDER_WORDS.needsSomething, REMINDER_WORDS.notThisDay, CHECK_IN_WORDS.wentWrong]);
  });

  it("a refusal knows its sentence, and is said from this area", () => {
    const many = new Refusal(REMINDER_REFUSALS.tooMany, { most: 50 });
    expect(isRefusal(many, REMINDER_REFUSALS.tooMany)).toBe(true);
    expect(refusalSaid(many, "en")).toBe("You can have up to 50 reminders.");
    for (const sentence of [REMINDER_REFUSALS.wentWrong, REMINDER_REFUSALS.needsSomething, REMINDER_REFUSALS.notThisDay, REMINDER_REFUSALS.hostsOnly, REMINDER_REFUSALS.notAllowed]) expect(refusalSaid(new Refusal(sentence), "en")).toBe(sentence);
  });

  it("the areas of this piece are listed once, sentences only, and no refusal stands in two refusals' areas", () => {
    expect(AREAS["reminder-refusals"]).toBe(REMINDER_REFUSALS);
    expect(AREAS.reminders).toBe(REMINDER_WORDS);
    expect(AREAS["home-host"]).toBe(HOME_HOST_WORDS);
    for (const [key, sentence] of Object.entries(REMINDER_REFUSALS)) expect(typeof sentence, key).toBe("string");
    for (const area of (Object.keys(AREAS) as Area[]).filter((name) => name.endsWith("-refusals") && name !== "reminder-refusals")) {
      for (const sentence of Object.values(REMINDER_REFUSALS)) expect(JSON.stringify(AREAS[area]), area).not.toContain(JSON.stringify(sentence));
    }
  });

  it("in English the server's reminder words are the ones the code writes", () => {
    expect(reminderSaidIn("en")).toEqual(REMINDER_ENGLISH);
  });
});

describe("where a host's half of Home is said (piece 3r)", () => {
  it("the server throws the refusals by their sentences, and what catches them says them in the reader's language", () => {
    const steps = source("src/lib/people/check-ins.ts");
    expect(steps).toContain("new ReminderError(REMINDER_REFUSALS.tooMany, { most: REMINDER.most })");
    expect(steps).not.toContain("CHECK_IN_WORDS");
    expect(source("src/app/contacts/actions.ts")).toContain("refusalSaid(error, language)");
    expect(source("src/app/api/app/reminders/[step]/route.ts")).toContain('refuseWith("not_valid", error, asked.language)');
    const pause = source("src/lib/missed-calls/missed-calls.ts");
    expect(pause).toContain("new MissedCallsError(CALLS_PAUSE_REFUSALS.onlyApp, { app: APP_NAME, supportEmail: SUPPORT_EMAIL })");
    expect(pause).toContain("new MissedCallsError(CALLS_PAUSE_REFUSALS.accountPaused)");
    expect(source("src/app/host/actions.ts")).toContain('takingAgainSaid(words(language, "calls-pause"), membersTold > 0)');
  });

  it("the page, the door and the apps ask the areas, and the old English names are read by no screen of this piece", () => {
    const page = source("src/app/page.tsx");
    for (const asked of ['words(language, "home-host")', "reminderSaidIn(language)", 'waitingRowParts(words(language, "hours-grid"), waitingCount, language)', "seeAllRequestsSaid(hostSaid, toList.length, language)"]) expect(page, asked).toContain(asked);
    for (const old of ["FOLLOW_UP_WORDS", "NOT_LATELY_WORDS", "CHECK_IN_WORDS", "WAIT_WORDS"]) expect(page, old).not.toContain(old);
    const door = source("src/lib/app-door/home.ts");
    for (const asked of ['words(language, "home-host")', "reminderSaidIn(language)", 'waitingRowParts(words(language, "hours-grid"), home.waitingCount, language)', "callsPauseFor(person, switches.memberships !== \"off\", language)"]) expect(door, asked).toContain(asked);
    for (const old of ["FOLLOW_UP_WORDS", "NOT_LATELY_WORDS", "CHECK_IN_WORDS", "WAIT_WORDS"]) expect(door, old).not.toContain(old);
    for (const screen of ["mobile/src/home/check-ins.tsx", "mobile/src/home/reminder-box.tsx", "src/components/reminder-box.tsx", "src/components/reminder-words.tsx", "src/components/check-in-bell-here.tsx"]) expect(source(screen), screen).not.toContain("CHECK_IN_WORDS");
    expect(source("mobile/src/home/sections.tsx")).toContain('useWords("home-host")');
    expect(source("mobile/src/app/(tabs)/index.tsx")).toContain("hostSaid.liftNotKnown");
  });

  it("the apps carry the two areas their screens say, and never a refusals' area or the pause box", () => {
    const carried = source("mobile/src/lib/words.ts");
    expect(carried).toContain('"home-host": HOME_HOST_WORDS');
    expect(carried).toContain("reminders: REMINDER_WORDS");
    for (const server of ["reminder-refusals", "pause-words", "calls-pause"]) expect(carried, server).not.toContain(server);
  });
});
