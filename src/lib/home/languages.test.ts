import { describe, expect, it } from "vitest";
import { directionOf, isLanguage, languageFor, languageInEffect, languageOf, LANGUAGES, openLanguagesFrom, ownNameOf, tagsOf, dateLocaleOf, writtenLocaleOf } from "./languages";

const ALL = LANGUAGES.map((language) => language.code).filter((code) => code !== "en");

describe("the languages Connect speaks", () => {
  it("English and the founder's 24, each once", () => {
    expect(LANGUAGES).toHaveLength(25);
    expect(new Set(LANGUAGES.map((language) => language.code)).size).toBe(25);
    expect(LANGUAGES[0].code).toBe("en");
    expect(ALL).toEqual(["de", "fr", "es", "it", "pt-BR", "pt-PT", "zh-Hans", "zh-Hant", "ja", "ko", "nl", "pl", "tr", "id", "ar", "hi", "sv", "da", "nb", "fi", "el", "cs", "hu", "ro"]);
  });

  it("only Arabic is written from right to left", () => {
    expect(LANGUAGES.filter((language) => directionOf(language.code) === "rtl").map((language) => language.code)).toEqual(["ar"]);
  });

  it("a language's own name", () => {
    expect([ownNameOf("de"), ownNameOf("ja"), ownNameOf("en")]).toEqual(["Deutsch", "日本語", "English"]);
  });

  it("knows its own codes and nothing else", () => {
    expect(isLanguage("pt-BR")).toBe(true);
    expect([isLanguage("pt"), isLanguage("DE"), isLanguage(""), isLanguage(null), isLanguage(7)]).toEqual([false, false, false, false, false]);
  });
});

describe("what a phone or a browser says, turned into one of them", () => {
  it("a plain language, with or without a place", () => {
    expect([languageOf("de"), languageOf("de-AT"), languageOf("DE_ch"), languageOf("fr-CA"), languageOf("en-GB"), languageOf("ja-JP")]).toEqual(["de", "de", "de", "fr", "en", "ja"]);
  });

  it("every Spanish is Spanish", () => {
    expect([languageOf("es"), languageOf("es-MX"), languageOf("es-419"), languageOf("es-AR")]).toEqual(["es", "es", "es", "es"]);
  });

  it("Portuguese: Portugal's for Portugal and the countries that write as it does, Brazil's for the rest", () => {
    expect([languageOf("pt"), languageOf("pt-BR")]).toEqual(["pt-BR", "pt-BR"]);
    expect([languageOf("pt-PT"), languageOf("pt-AO"), languageOf("pt-MZ"), languageOf("pt_pt")]).toEqual(["pt-PT", "pt-PT", "pt-PT", "pt-PT"]);
  });

  it("Chinese: the way of writing first, then the place", () => {
    expect([languageOf("zh"), languageOf("zh-CN"), languageOf("zh-SG"), languageOf("zh-Hans"), languageOf("zh-Hans-HK")]).toEqual(["zh-Hans", "zh-Hans", "zh-Hans", "zh-Hans", "zh-Hans"]);
    expect([languageOf("zh-TW"), languageOf("zh-HK"), languageOf("zh-MO"), languageOf("zh-Hant"), languageOf("zh-Hant-CN")]).toEqual(["zh-Hant", "zh-Hant", "zh-Hant", "zh-Hant", "zh-Hant"]);
  });

  it("both Norwegians, and the old codes", () => {
    expect([languageOf("nb-NO"), languageOf("nn"), languageOf("no"), languageOf("in-ID"), languageOf("id")]).toEqual(["nb", "nb", "nb", "id", "id"]);
  });

  it("a language that is not ours is none", () => {
    expect([languageOf("bg"), languageOf("ru-RU"), languageOf("he"), languageOf(""), languageOf("x"), languageOf("english")]).toEqual([null, null, null, null, null, null]);
  });
});

describe("the tags a browser sends", () => {
  it("in the person's order", () => {
    expect(tagsOf("de-CH,de;q=0.9,en;q=0.8")).toEqual(["de-CH", "de", "en"]);
    expect(tagsOf("en;q=0.5, ja;q=0.9, fr")).toEqual(["fr", "ja", "en"]);
  });

  it("leaves out what was ruled out, 'any', and what is no tag", () => {
    expect(tagsOf("de;q=0, *, en-US;q=0.3, <script>, ,")).toEqual(["en-US"]);
    expect(tagsOf(null)).toEqual([]);
    expect(tagsOf("")).toEqual([]);
  });

  it("the same weight keeps the order written", () => {
    expect(tagsOf("pl,cs,hu")).toEqual(["pl", "cs", "hu"]);
  });

  it("a very long header is cut", () => {
    expect(tagsOf(Array.from({ length: 60 }, () => "de").join(","))).toHaveLength(20);
  });
});

describe("the founder's list of open languages", () => {
  it("as kept: codes with commas, in the list's own order, never English, never a stranger", () => {
    expect(openLanguagesFrom("ja, de,xx,en,de")).toEqual(["de", "ja"]);
    expect(openLanguagesFrom("")).toEqual([]);
    expect(openLanguagesFrom(null)).toEqual([]);
  });
});

describe("the language for someone", () => {
  it("the first of their languages that is ours and open", () => {
    expect(languageFor(["de-DE", "en"], ["de"])).toBe("de");
    expect(languageFor(["bg", "de", "en"], ["de"])).toBe("de");
    expect(languageFor(["ar", "fr"], ["fr"])).toBe("fr");
  });

  it("English while their language is closed, when it is not ours, and when nothing is known", () => {
    expect(languageFor(["de-DE"], [])).toBe("en");
    expect(languageFor(["bg-BG"], ALL)).toBe("en");
    expect(languageFor([], ALL)).toBe("en");
  });

  it("English comes first when they put it first", () => {
    expect(languageFor(["en-US", "de"], ["de"])).toBe("en");
  });

  it("their own choice wins over the phone or browser", () => {
    expect(languageInEffect({ chosen: "en", tags: ["de"], open: ["de"] })).toBe("en");
    expect(languageInEffect({ chosen: "ja", tags: ["de"], open: ["de", "ja"] })).toBe("ja");
  });

  it("a choice that is closed counts as no choice", () => {
    expect(languageInEffect({ chosen: "ja", tags: ["de"], open: ["de"] })).toBe("de");
    expect(languageInEffect({ chosen: "ja", tags: ["de"], open: [] })).toBe("en");
  });

  it("a founder's account may look at a closed language by choosing it, and only by choosing it", () => {
    expect(languageInEffect({ chosen: "ja", tags: ["de"], open: [], founder: true })).toBe("ja");
    expect(languageInEffect({ chosen: null, tags: ["de"], open: [], founder: true })).toBe("en");
  });

  it("a choice that is no language of ours is no choice", () => {
    expect(languageInEffect({ chosen: "xx", tags: ["fr"], open: ["fr"], founder: true })).toBe("fr");
    expect(languageInEffect({ chosen: undefined, tags: [], open: ALL })).toBe("en");
  });
});

describe("what a browser says, read strictly (Astra, 24 December 2026)", () => {
  it("a weight in capitals, a weight of nothing, and a weight that is none", () => {
    expect(tagsOf("de;Q=0,fr")).toEqual(["fr"]);
    expect(tagsOf("de;q=-1,fr")).toEqual(["fr"]);
    expect(tagsOf("en,fr;q=2")).toEqual(["en"]);
    expect(tagsOf("fr ;q=1,de;q=0.2")).toEqual(["fr", "de"]);
    expect(tagsOf("de;q=0.5,fr;q=0.8")).toEqual(["fr", "de"]);
  });

  it("a private note at the end of a tag is not a place or a way of writing", () => {
    expect(languageOf("zh-CN-x-hant")).toBe("zh-Hans");
    expect(languageOf("pt-BR-x-pt")).toBe("pt-BR");
    expect(languageOf("zh-Hant-HK-u-nu-latn")).toBe("zh-Hant");
  });
});

describe("how a date is written on a page", () => {
  it("an English page writes it the device's own way, as before there were languages", () => {
    expect(dateLocaleOf("en", "en-GB")).toBeUndefined();
    expect(dateLocaleOf("en", "de-DE")).toBeUndefined();
    expect(dateLocaleOf("en", null)).toBeUndefined();
  });

  it("a page in the device's own language keeps the device's own way too: an Austrian phone writes the Austrian way", () => {
    expect(dateLocaleOf("de", "de-AT")).toBeUndefined();
    expect(dateLocaleOf("pt-PT", "pt-PT")).toBeUndefined();
    expect(dateLocaleOf("zh-Hant", "zh-TW")).toBeUndefined();
  });

  it("a page in a language the device does not speak names that language, so the month is not in another one", () => {
    expect(dateLocaleOf("de", "en-US")).toBe("de");
    expect(dateLocaleOf("pt-PT", "pt-BR")).toBe("pt-PT");
    expect(dateLocaleOf("ja", null)).toBe("ja");
    expect(dateLocaleOf("ar", "")).toBe("ar");
    // Every one of our codes is a name the date tools know.
    for (const language of LANGUAGES) expect(() => new Intl.DateTimeFormat(language.code), language.code).not.toThrow();
  });

  it("a moment inside a sentence follows that sentence's language: the page's way when it is the page's, the American way while it waits", () => {
    // The sentence is in the page's language: whatever the page writes dates with, the device's own way included.
    expect(writtenLocaleOf("en", "en", undefined)).toBeUndefined();
    expect(writtenLocaleOf("de", "de", undefined)).toBeUndefined();
    expect(writtenLocaleOf("de", "de", "de")).toBe("de");
    // A sentence that still waits for its translation is English on a German page: never the German way, whatever the device speaks.
    expect(writtenLocaleOf("en", "de", undefined)).toBe("en-US");
    expect(writtenLocaleOf("en", "de", "de")).toBe("en-US");
    expect(new Date("2026-12-15T09:30:00.000Z").toLocaleDateString(writtenLocaleOf("en", "de", "de"), { month: "short", day: "numeric", timeZone: "UTC" })).toBe("Dec 15");
    // (Never asked today: a sentence in a language that is not the page's is written in its own.)
    expect(writtenLocaleOf("ja", "de", "de")).toBe("ja");
  });
});
