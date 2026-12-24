import { keptLanguage, languageNamed, phoneTags } from "./language-rules";

describe("what the app says about its phone's languages (plans/171)", () => {
  it("the phone's languages in the owner's order, as a browser writes them", () => {
    expect(phoneTags([{ languageTag: "de-CH" }, { languageTag: "fr-CH" }, { languageTag: "en-US" }])).toBe("de-CH,fr-CH,en-US");
    expect(phoneTags([{ languageTag: "zh-Hans-CN" }])).toBe("zh-Hans-CN");
    // An Android phone adds its calendar and digits to the tag: the language is what stands before.
    expect(phoneTags([{ languageTag: "de-DE-u-ca-gregory" }, { languageTag: "en-US" }])).toBe("de-DE,en-US");
    expect(phoneTags([{ languageTag: "ar-EG-u-nu-latn" }, { languageTag: "ar-EG" }])).toBe("ar-EG");
  });

  it("none twice, and no more than a few", () => {
    expect(phoneTags([{ languageTag: "de-DE" }, { languageTag: "de-DE" }])).toBe("de-DE");
    expect(phoneTags(Array.from({ length: 20 }, (_, at) => ({ languageTag: `x${String.fromCharCode(97 + at)}` }))).split(",")).toHaveLength(8);
  });

  it("only what reads as a language goes into the mark; a phone that names none is said as English", () => {
    expect(phoneTags([{ languageTag: "de-DE\r\nx-injected: 1" }, { languageTag: "fr-FR" }])).toBe("fr-FR");
    expect(phoneTags([{ languageTag: "de;q=0.1" }, { languageTag: 7 }, {}])).toBe("en");
    expect(phoneTags([])).toBe("en");
    expect(phoneTags(null)).toBe("en");
  });
});

describe("the language the server names", () => {
  it("is taken when it is one of ours", () => {
    expect(languageNamed({ language: "de" })).toBe("de");
    expect(languageNamed({ language: "pt-BR" })).toBe("pt-BR");
    expect(languageNamed({ language: "en" })).toBe("en");
  });

  it("is nothing for a server from before the plan, or for anything else: the app then stays as it is", () => {
    expect(languageNamed({})).toBeNull();
    expect(languageNamed({ language: "Deutsch" })).toBeNull();
    expect(languageNamed({ language: null })).toBeNull();
    expect(languageNamed(null)).toBeNull();
    expect(languageNamed("de")).toBeNull();
  });
});

describe("the language the phone kept from last time", () => {
  it("is one of ours, or English", () => {
    expect(keptLanguage("de")).toBe("de");
    expect(keptLanguage(null)).toBe("en");
    expect(keptLanguage("something else")).toBe("en");
  });
});
