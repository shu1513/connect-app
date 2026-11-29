import type { AppHosting } from "../../../src/lib/app-door/types";
import { applyBody, changeBody, isHosting, shownOf, startOf, tickLanguage, tickWords, type ProfileForm } from "./hosting-rules";

const hosting = (over: Partial<AppHosting> = {}): AppHosting => ({
  paused: null,
  start: { title: "Getting started", intro: "…", onWebsite: "On the website for now.", steps: [{ key: "profile", done: false, words: "Fill in your profile.", note: null, where: "profile" }] },
  agreements: [{ name: "host-agreement", title: "Host Agreement", version: "2026-11-20", href: "/host-agreement?version=2026-11-20" }],
  coming: [],
  box: null,
  seller: { question: "?", choices: [{ value: "private", label: "Private" }], hint: "…", chosen: null },
  profile: null,
  form: {
    intro: "…",
    tick: "I have read and accept the",
    forGood: "…",
    name: { min: 2, max: 50, hint: "…", start: "Hana" },
    handle: { min: 3, max: 30, hint: "…" },
    about: { max: 300 },
    countries: [{ value: "US", label: "United States" }],
    countryHint: "…",
    languages: [{ value: "en", label: "English" }],
    languagesMost: 2,
    languagesNone: "…",
    price: { label: "Price", start: "20.00", notes: [] },
  },
  rules: { cancel: { title: "…", intro: "…", choices: [{ minutes: 0, label: "Any time" }], chosen: 0, save: "Save rule" }, verified: { title: "…", label: "…", hint: "…", on: false } },
  accounts: null,
  ...over,
});
const profile = { status: "approved", words: "…", reason: null, page: "/h/hana", handle: "hana", country: "United States", displayName: "Hana H", about: "Gardens.", languages: ["en"], languageNames: ["English"], hidden: false, hide: "Hide my profile" };
const typed: ProfileForm = { displayName: " Hana ", handle: "Hana_1", about: "x", price: "20", country: "US", languages: ["en"], sellerKind: "private", agreed: true };

describe("the server's answer for the Hosting screens", () => {
  it("is taken when it is whole, with or without a profile, a box or a list of steps", () => {
    expect(isHosting(hosting())).toBe(true);
    expect(isHosting(hosting({ profile, start: null, box: { title: "One thing", words: "…" }, paused: "Paused." }))).toBe(true);
  });
  it("is taken with a host's accounts, each with its sentences, its code and its buttons", () => {
    const accounts = {
      title: "Your social media accounts",
      intro: "…",
      elsewhere: [],
      list: [{ id: "a1", name: "Instagram: @hana", lines: [["Put this code anywhere in that account's bio:"], ["The code works until ", { time: "2026-12-01T10:00:00.000Z" }, "."]], code: "connect-1234", ready: "Check now", remove: "Remove" }],
      add: { network: "Network", networks: [{ value: "instagram", label: "Instagram" }], name: "Account name", nameMost: 200, hint: "…", button: "Add" },
    };
    expect(isHosting(hosting({ profile, accounts }))).toBe(true);
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, list: [{ ...accounts.list[0], lines: [[{ time: "not a moment" }]] }] } })).toBe(false);
    expect(isHosting({ ...hosting({ profile }), accounts: { ...accounts, add: { ...accounts.add, networks: "instagram" } } })).toBe(false);
  });
  it("is not taken when a part is missing or of another kind", () => {
    expect(isHosting(null)).toBe(false);
    expect(isHosting({ error: { code: "paused" } })).toBe(false);
    expect(isHosting({ ...hosting(), agreements: [{ name: "host-agreement" }] })).toBe(false);
    expect(isHosting({ ...hosting(), profile: { ...profile, hidden: "no" } })).toBe(false);
    expect(isHosting({ ...hosting(), start: { ...hosting().start, steps: [{ key: "x", done: false, words: "…", note: null, where: "elsewhere" }] } })).toBe(false);
    expect(isHosting({ ...hosting(), rules: { cancel: hosting().rules.cancel } })).toBe(false);
    expect(isHosting({ ...hosting(), form: { ...hosting().form, price: { label: "Price" } } })).toBe(false);
  });
});

describe("the form", () => {
  it("starts empty for someone who applies, with the server's start values", () => {
    expect(startOf(hosting())).toEqual({ displayName: "Hana", handle: "", about: "", price: "20.00", country: "", languages: [], sellerKind: null, agreed: false });
  });
  it("starts as the profile stands for a host, and never with the tick set", () => {
    const start = startOf(hosting({ profile, seller: { ...hosting().seller, chosen: "business" }, form: { ...hosting().form, name: { ...hosting().form.name, start: "Hana H" }, price: { ...hosting().form.price, start: "25.50" } } }));
    expect(start).toEqual({ displayName: "Hana H", handle: "", about: "Gardens.", price: "25.50", country: "", languages: ["en"], sellerKind: "business", agreed: false });
  });
  it("a language is ticked and unticked; past the most allowed a further tick does nothing", () => {
    expect(tickLanguage([], "en", 2)).toEqual(["en"]);
    expect(tickLanguage(["en"], "en", 2)).toEqual([]);
    expect(tickLanguage(["en", "fr"], "de", 2)).toEqual(["en", "fr"]);
    expect(tickLanguage(["en", "fr"], "fr", 2)).toEqual(["en"]);
  });
  it("sends everything as typed, and the documents' versions only with the tick", () => {
    const { agreements } = hosting();
    expect(applyBody(typed, agreements)).toEqual({ displayName: " Hana ", handle: "Hana_1", about: "x", price: "20", country: "US", languages: ["en"], sellerKind: "private", agreed: true, agreements: [{ name: "host-agreement", version: "2026-11-20" }] });
    expect(applyBody({ ...typed, agreed: false }, agreements)).toMatchObject({ agreed: false, agreements: [] });
    expect(shownOf(agreements)).toEqual([{ name: "host-agreement", version: "2026-11-20" }]);
  });
  it("a change never sends the handle, the country or anything about the agreement", () => {
    expect(changeBody(typed)).toEqual({ displayName: " Hana ", about: "x", price: "20", languages: ["en"], sellerKind: "private" });
  });
  it("the tick names each document by its title", () => {
    expect(tickWords("I have read and accept the", hosting().agreements)).toBe("I have read and accept the Host Agreement.");
  });
});
