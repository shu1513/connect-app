import { describe, expect, it, vi } from "vitest";

// Only the kinds of refusal are tried here: their steps ask the database, and the check scripts cover those.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

// A made-up area of refusals with a made-up translation, laid beside the real areas: no sentence of part 4 is in an
// area yet (the later pieces move them), and no translation file is read for it. The German puts the name before
// the number, the other way round from the English.
const made = vi.hoisted(() => ({
  english: {
    gone: "This is no longer here.",
    tooMany: "You can have {limit, plural, one {# open thing} other {# open things}} with {host}.",
  } as const,
  german: {
    gone: ["This is no longer here.", "Das gibt es hier nicht mehr."],
    tooMany: ["You can have {limit, plural, one {# open thing} other {# open things}} with {host}.", "Mit {host} geht höchstens {limit, plural, one {# offene Sache} other {# offene Sachen}}."],
  } as const,
}));
vi.mock("@/words/areas", async () => {
  const real = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = translated(made.english, made.german);
  return {
    ...real,
    AREAS: { ...real.AREAS, "made-up-refusals": made.english },
    words: (language: string, area: string) => (area === "made-up-refusals" ? (language === "de" ? german : made.english) : real.words(language as never, area as never)),
  };
});

import { ContributionError } from "@/lib/contributions/rules";
import { ChoiceError } from "@/lib/disputes/choose";
import { isRefusal, isRefusalOf, Refusal } from "@/lib/home/refusal";
import { NotFinishedYet } from "@/lib/membership/fourteen-days";
import { MembershipError, MembershipNotFound } from "@/lib/membership/rules";
import { ProjectError } from "@/lib/projects/rules";
import { RequestError } from "@/lib/refunds/rules";
import { BlockError } from "@/lib/safety/blocks";
import { FaceCheckError } from "@/lib/safety/face-check";
import { ReportPictureError } from "@/lib/safety/report-picture";
import { ReportError } from "@/lib/safety/reports";
import { refusalAreas, refusalSaid } from "./said";

const WORDS = made.english;

/** The nine kinds of error of part 4, and the three that are a membership's refusal under another name. */
const KINDS = {
  MembershipError,
  MembershipNotFound,
  NotFinishedYet,
  ProjectError,
  ContributionError,
  RequestError,
  ReportError,
  FaceCheckError,
  ReportPictureError,
  ChoiceError,
  BlockError,
} as const;

describe("part 4's refusals know their sentence (plans/171, part 4, piece 4a)", () => {
  it("the made-up area is one of the areas made for refusals", () => {
    expect(refusalAreas()).toContain("made-up-refusals");
  });

  for (const [name, Kind] of Object.entries(KINDS)) {
    it(`${name}: a finished English text reads as before, everywhere and in every language`, () => {
      // (Typed as any text, as a sentence put together in the code is: braces in it are not read as blanks.)
      const text: string = "Sam {the} Great has 3 members, which is the most.";
      const error = new Kind(text);
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(Refusal);
      expect(error).toBeInstanceOf(Kind);
      expect(error.message).toBe(text);
      expect(error.sentence).toBe(text);
      expect(error.values).toEqual({});
      expect(refusalSaid(error, "en")).toBe(text);
      expect(refusalSaid(error, "de")).toBe(text);
      // Which refusal it is can still be asked, by the very text it was made from.
      expect(isRefusal(error, text)).toBe(true);
      expect(isRefusal(new Error(text), text)).toBe(false);
    });

    it(`${name}: a sentence of a "-refusals" area is said in the reader's language, with its own values`, () => {
      const error = new Kind(WORDS.tooMany, { limit: 3, host: "Maya" });
      expect(error).toBeInstanceOf(Kind);
      // Its message is the sentence in English, for logs, for what is written down, and for every check that reads English.
      expect(error.message).toBe("You can have 3 open things with Maya.");
      expect(error.sentence).toBe(WORDS.tooMany);
      expect(error.values).toEqual({ limit: 3, host: "Maya" });
      expect(refusalSaid(error, "en")).toBe("You can have 3 open things with Maya.");
      expect(refusalSaid(error, "de")).toBe("Mit Maya geht höchstens 3 offene Sachen.");
      expect(refusalSaid(new Kind(WORDS.tooMany, { limit: 1, host: "Maya" }), "de")).toBe("Mit Maya geht höchstens 1 offene Sache.");
      expect(refusalSaid(new Kind(WORDS.gone), "de")).toBe("Das gibt es hier nicht mehr.");
      // A language with no translation of it says it in English, whole.
      expect(refusalSaid(error, "fr")).toBe("You can have 3 open things with Maya.");
      // Which refusal it is, is asked by the sentence and never by the text.
      expect(isRefusal(error, WORDS.tooMany)).toBe(true);
      expect(isRefusal(error, WORDS.gone)).toBe(false);
      expect(isRefusal(error, "You can have 3 open things with Maya.")).toBe(false);
      expect(isRefusalOf(new Kind(WORDS.gone), Object.values(WORDS))).toBe(true);
    });
  }

  it("a blank that was forgotten does not compile, for any of them", () => {
    // @ts-expect-error the sentence has two blanks
    new MembershipError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new ProjectError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new ContributionError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new RequestError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new ReportError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new FaceCheckError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new ReportPictureError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new ChoiceError(WORDS.tooMany);
    // @ts-expect-error the sentence has two blanks
    new BlockError(WORDS.tooMany);
    // @ts-expect-error a count needs a number
    new MembershipNotFound(WORDS.tooMany, { limit: "3", host: "Maya" });
  });

  it("a membership that is not there, and a month not finished yet, are still a membership's refusal", () => {
    // The phone apps' addresses answer "not found" for the first by its kind, and every page that shows a
    // membership's refusal shows these two as well.
    expect(new MembershipNotFound("Membership not found.")).toBeInstanceOf(MembershipError);
    expect(new MembershipNotFound(WORDS.gone)).toBeInstanceOf(MembershipError);
    expect(new NotFinishedYet(WORDS.gone)).toBeInstanceOf(MembershipError);
    expect(new MembershipError("Membership not found.")).not.toBeInstanceOf(MembershipNotFound);
  });

  it("one kind is never taken for another", () => {
    const kinds = [MembershipError, ProjectError, ContributionError, RequestError, ReportError, FaceCheckError, ReportPictureError, ChoiceError, BlockError];
    for (const Kind of kinds) for (const Other of kinds) expect(new Kind(WORDS.gone) instanceof Other, `${Kind.name} as ${Other.name}`).toBe(Kind === Other);
  });
});
