import { describe, expect, it, vi } from "vitest";
import { idMark, idMarkKeyConfigured, markSettings, TEST_MARK, tidyNumber } from "./id-mark";

const KEY = "a-secret-that-is-long-enough-for-the-mark";
const live = { test: false, testAccount: null };
const passport = { number: "P1234567", kind: "passport", country: "US" };

describe("tidyNumber: one document, one way to write its number", () => {
  it("takes out spaces, dashes and dots, and writes capitals", () => {
    expect(tidyNumber(" p12-345 6.7 ")).toBe("P1234567");
  });
  it("folds full-width digits and letters into the plain ones", () => {
    expect(tidyNumber("Ｐ１２３４５６７")).toBe("P1234567");
  });
  it("keeps letters of other alphabets: they are part of the number", () => {
    expect(tidyNumber("аб 123")).toBe("АБ123");
  });
});

describe("idMark: the scrambled mark of an ID (plans/86, decisions 3, 5 and 14)", () => {
  it("is the same for the same document however its number was typed", () => {
    expect(idMark({ ...passport, number: "p12 345-67", kind: " Passport ", country: "us" }, KEY, live)).toBe(idMark(passport, KEY, live));
  });
  it("is another one for another number, another kind of document, another country, or another secret", () => {
    const mark = idMark(passport, KEY, live);
    expect(idMark({ ...passport, number: "P1234568" }, KEY, live)).not.toBe(mark);
    expect(idMark({ ...passport, kind: "id_card" }, KEY, live)).not.toBe(mark);
    expect(idMark({ ...passport, country: "CA" }, KEY, live)).not.toBe(mark);
    expect(idMark(passport, `${KEY}!`, live)).not.toBe(mark);
  });
  it("never holds the number, and has a fixed length", () => {
    const mark = idMark(passport, KEY, live)!;
    expect(mark).toMatch(/^[0-9a-f]{64}$/);
    expect(mark).not.toContain("1234567");
  });
  it("is null when the number, the kind or the country is missing: all three are needed", () => {
    expect(idMark({ ...passport, number: null }, KEY, live)).toBeNull();
    expect(idMark({ ...passport, number: " - " }, KEY, live)).toBeNull();
    expect(idMark({ ...passport, kind: undefined }, KEY, live)).toBeNull();
    expect(idMark({ ...passport, country: "" }, KEY, live)).toBeNull();
  });
  it("refuses a secret that is missing or too short", () => {
    expect(() => idMark(passport, "short", live)).toThrow();
    // "Missing" is asked of the settings, so this machine's own secret must not answer for it.
    vi.stubEnv("ID_MARK_KEY", "");
    expect(idMarkKeyConfigured(undefined)).toBe(false);
    vi.unstubAllEnvs();
    expect(idMarkKeyConfigured("x".repeat(31))).toBe(false);
    expect(idMarkKeyConfigured("x".repeat(32))).toBe(true);
  });
  it("two driving licences with one number from two states are two IDs; a passport has no state", () => {
    const licence = { number: "12345678", kind: "driving_license", country: "US" };
    const texas = idMark({ ...licence, region: "TX" }, KEY, live);
    expect(texas).not.toBe(idMark({ ...licence, region: "AZ" }, KEY, live));
    expect(texas).toBe(idMark({ ...licence, region: " tx " }, KEY, live));
    expect(idMark({ ...passport, region: "TX" }, KEY, live)).toBe(idMark(passport, KEY, live));
    // Japan: one number for the whole country, and a move is written onto the same licence.
    const japanese = { number: "012345678901", kind: "driving_license", country: "JP" };
    expect(idMark({ ...japanese, region: "Hokkaido" }, KEY, live)).toBe(idMark({ ...japanese, region: "Tokyo" }, KEY, live));
  });
  it("a mark made with test keys says so, and can never be taken for a real one", () => {
    const test = idMark(passport, KEY, { test: true, testAccount: null })!;
    expect(test.startsWith(TEST_MARK)).toBe(true);
    expect(test).not.toBe(idMark(passport, KEY, live));
  });
  it("with test keys the account is mixed in, so two test accounts with Stripe's one test number do not collide", () => {
    const anna = idMark(passport, KEY, { test: true, testAccount: "anna" });
    expect(anna).not.toBe(idMark(passport, KEY, { test: true, testAccount: "ben" }));
    expect(anna).toBe(idMark(passport, KEY, { test: true, testAccount: "anna" }));
  });
});

describe("markSettings: how marks are made on this server", () => {
  it("a live restricted key gives the real thing, and ignores the test switch", () => {
    expect(markSettings({ STRIPE_IDENTITY_KEY: "rk_live_x" })).toEqual({ test: false, mixAccount: false });
    expect(markSettings({ STRIPE_IDENTITY_KEY: "rk_live_x", ID_MARK_TEST_SHARED: "yes" })).toEqual({ test: false, mixAccount: false });
  });
  it("a test key, or none, mixes the account in, unless the switch asks for the real behaviour", () => {
    expect(markSettings({ STRIPE_IDENTITY_KEY: "rk_test_x" })).toEqual({ test: true, mixAccount: true });
    expect(markSettings({})).toEqual({ test: true, mixAccount: true });
    expect(markSettings({ STRIPE_IDENTITY_KEY: "rk_test_x", ID_MARK_TEST_SHARED: "yes" })).toEqual({ test: true, mixAccount: false });
  });
});
