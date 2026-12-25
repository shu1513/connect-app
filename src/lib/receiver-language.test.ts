import { beforeEach, describe, expect, it, vi } from "vitest";

// The database is stood in for: `kept` is what an account's row holds, and each read of it is counted.
const kept = vi.fn();
vi.mock("@/db", async () => ({ db: { select: () => ({ from: () => ({ where: () => kept() }) }) }, schema: await vi.importActual("@/db/schema") }));
// The founder's list of open languages, with the reader it was asked through.
const switches = vi.fn();
vi.mock("./safety/switches", () => ({ switches: (reader: unknown) => switches(reader) }));
// Which languages the emails are translated into (./written-in.ts): all of them, but where a test says otherwise.
const written = vi.fn((language: string) => language !== "xx");
vi.mock("./written-in", () => ({ writtenIn: (language: string) => written(language) }));

import { db } from "@/db";
import { receiverLanguages } from "./receiver-language";

beforeEach(() => {
  kept.mockReset().mockResolvedValue([]);
  switches.mockReset().mockResolvedValue({ openLanguages: ["de", "ja"] });
});

describe("the language to write in for the person who receives something", () => {
  it("their kept language while the founder has it open; English when it is closed, unknown, or none is kept", async () => {
    const languages = receiverLanguages();
    expect(await languages.of({ language: "de" })).toBe("de");
    expect(await languages.of({ language: "ja" })).toBe("ja");
    expect(await languages.of({ language: "fr" })).toBe("en");
    expect(await languages.of({ language: "klingon" })).toBe("en");
    expect(await languages.of({ language: "en" })).toBe("en");
    expect(await languages.of({ language: null })).toBe("en");
    expect(await languages.of(null)).toBe("en");
    expect(await languages.of(undefined)).toBe("en");
  });

  it("an open language whose emails are not translated yet: English, whole, until a round of translating has filled them", async () => {
    written.mockImplementation((language: string) => language === "ja");
    const languages = receiverLanguages();
    expect(await languages.of({ language: "de" })).toBe("en");
    expect(await languages.of({ language: "ja" })).toBe("ja");
    expect(await languages.ofId("u1")).toBe("en");
    written.mockImplementation((language: string) => language !== "xx");
  });

  it("every language is closed (as today): everybody is written to in English", async () => {
    switches.mockResolvedValue({ openLanguages: [] });
    const languages = receiverLanguages();
    for (const language of ["de", "ja", "ar", "pt-BR"]) expect(await languages.of({ language })).toBe("en");
  });

  it("a row that holds more than the language is taken as it is: the one read beside the time zone", async () => {
    expect(await receiverLanguages().of({ id: "u1", name: "Sam", email: "sam@example.test", timeZone: "Europe/Berlin", language: "de" } as { language: string | null })).toBe("de");
  });

  it("the founder's list is read at most once for one look-up, however many receivers are asked about", async () => {
    const languages = receiverLanguages();
    await Promise.all([languages.of({ language: "de" }), languages.of({ language: "ja" }), languages.of({ language: "fr" })]);
    await languages.of({ language: "de" });
    await languages.ofId("u1");
    expect(switches).toHaveBeenCalledTimes(1);
    // Another request, or the helper's next round, makes its own look-up and reads the list anew: a language the founder opened or closed in between counts from then.
    switches.mockResolvedValue({ openLanguages: [] });
    expect(await receiverLanguages().of({ language: "de" })).toBe("en");
    expect(switches).toHaveBeenCalledTimes(2);
  });

  it("someone with no language kept, or with English, costs no read of the list at all", async () => {
    const languages = receiverLanguages();
    await languages.of({ language: null });
    await languages.of({ language: "en" });
    await languages.of(null);
    await languages.of({ language: "not a language" });
    expect(switches).not.toHaveBeenCalled();
  });

  it("by id: one small read of the person's language, then the same rule", async () => {
    const languages = receiverLanguages();
    kept.mockResolvedValueOnce([{ language: "de" }]);
    expect(await languages.ofId("u1")).toBe("de");
    kept.mockResolvedValueOnce([{ language: "fr" }]);
    expect(await languages.ofId("u2")).toBe("en");
    kept.mockResolvedValueOnce([{ language: null }]);
    expect(await languages.ofId("u3")).toBe("en");
    // Nobody with that id: English.
    kept.mockResolvedValueOnce([]);
    expect(await languages.ofId("gone")).toBe("en");
    expect(kept).toHaveBeenCalledTimes(4);
    expect(switches).toHaveBeenCalledTimes(1);
  });

  it("reads through the database step it was made with, so a step never waits for a second connection", async () => {
    const stepReads = vi.fn().mockResolvedValue([{ language: "ja" }]);
    const step = { select: () => ({ from: () => ({ where: () => stepReads() }) }) } as unknown as Pick<typeof db, "select">;
    const languages = receiverLanguages(step);
    expect(await languages.ofId("u1")).toBe("ja");
    expect(stepReads).toHaveBeenCalledTimes(1);
    expect(kept).not.toHaveBeenCalled();
    expect(switches).toHaveBeenCalledWith(step);
    // With no step named, the database itself.
    await receiverLanguages().of({ language: "de" });
    expect(switches).toHaveBeenLastCalledWith(db);
  });

  it("a read of the list that failed is not kept: the next asking reads again", async () => {
    const languages = receiverLanguages();
    switches.mockRejectedValueOnce(new Error("the database is away"));
    await expect(languages.of({ language: "de" })).rejects.toThrow("the database is away");
    expect(await languages.of({ language: "de" })).toBe("de");
    expect(switches).toHaveBeenCalledTimes(2);
  });

  it("a database step has one look-up: a hundred people written to in one step cost one read of the founder's list", async () => {
    const step = { select: () => ({ from: () => ({ where: () => kept() }) }) } as unknown as typeof db;
    for (let person = 0; person < 100; person++) expect(await receiverLanguages(step).of({ language: "de" })).toBe("de");
    expect(switches).toHaveBeenCalledTimes(1);
    expect(switches).toHaveBeenCalledWith(step);
    // Another step asks for itself; the plain connection is asked every time (it outlives a step, and the ticks change).
    const other = { select: step.select } as unknown as typeof db;
    await receiverLanguages(other).of({ language: "de" });
    expect(switches).toHaveBeenCalledTimes(2);
    await receiverLanguages().of({ language: "de" });
    await receiverLanguages().of({ language: "de" });
    expect(switches).toHaveBeenCalledTimes(4);
  });
});
