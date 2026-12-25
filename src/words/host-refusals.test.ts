import { describe, expect, it, vi } from "vitest";

// Only the kinds of refusal are tried here: everything that asks the database or Stripe is covered by the check scripts.
// (The tables' own descriptions are the real ones: some files build a question from them as they are read.)
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
vi.mock("server-only", () => ({}));

import { CalendarError } from "@/lib/booking/calendar";
import { BookingError } from "@/lib/booking/refused";
import { DOOR_WORDS } from "@/lib/app-door/door-words";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { MissedCallsError } from "@/lib/missed-calls/missed-calls";
import { PayoutSetupError } from "@/lib/payments/hosts";
import { MoneyError } from "@/lib/payments/operations";
import { ReminderError } from "@/lib/people/check-ins";
import { NoteChangedError, NoteError } from "@/lib/people/contacts";
import { ProfileError } from "@/lib/profiles/profiles";
import { IdentityError } from "@/lib/safety/identity";
import { refusalSaid } from "./said";

/**
 * The kinds of error a host's steps throw (plans/171, part 3, piece 3a): each is a refusal that can know its
 * sentence, and each still takes a finished English text and keeps it to the letter.
 */
const KINDS = { BookingError, CalendarError, IdentityError, MissedCallsError, MoneyError, NoteError, PayoutSetupError, ProfileError, ReminderError } as const;

// No area made for a host's refusals exists yet, so the lookup is shown on two areas that are translated.
const HERE = ["sign-in", "door"] as const;

describe("a host's refusals (piece 3a)", () => {
  for (const [name, Kind] of Object.entries(KINDS)) {
    it(`${name}: a finished English text is its message, to the letter, braces and all`, () => {
      const text: string = "Those hours overlap hours you already have on Monday {sic}. Nothing was saved.";
      const error = new Kind(text);
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(Refusal);
      expect(error).toBeInstanceOf(Kind);
      expect(error.message).toBe(text);
      expect(error.sentence).toBe(text);
      expect(error.values).toEqual({});
      // Nobody has moved it: every reader gets the English it was thrown with.
      expect(refusalSaid(error, "de")).toBe(text);
      expect(refusalSaid(error, "en")).toBe(text);
    });

    it(`${name}: made from a words object's entry and its values, it knows its sentence and is said in the reader's language`, () => {
      const error = new Kind(DOOR_WORDS.update_needed, { app: "Creator Blvd" });
      expect(error.message).toBe(DOOR_WORDS.update_needed.replace("{app}", "Creator Blvd"));
      expect(isRefusal(error, DOOR_WORDS.update_needed)).toBe(true);
      expect(isRefusal(error, SIGN_IN_WORDS.passwordChanged)).toBe(false);
      const german = refusalSaid(error, "de", HERE);
      expect(german).toContain("Creator Blvd");
      expect(german).not.toBe(error.message);
    });
  }

  it("one kind is not another: whoever catches by kind catches what it caught before", () => {
    const kinds = Object.values(KINDS);
    for (const Kind of kinds) for (const Other of kinds) if (Kind !== Other) expect(new Kind("No."), `${Kind.name} / ${Other.name}`).not.toBeInstanceOf(Other);
  });

  it("a note changed somewhere else is still a note's refusal, with the sentence it always had", () => {
    const error = new NoteChangedError();
    expect(error).toBeInstanceOf(NoteError);
    expect(error.message).toBe("This note was changed somewhere else. Copy what you typed, then reload the page to see the newer note.");
  });
});
