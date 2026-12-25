import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/home/languages";
import { stripeLocaleOf } from "./stripe-language";

// Every tag Stripe's card form knows, besides "auto" (`StripeElementLocale` in @stripe/stripe-js, version 10).
const STRIPE_KNOWS = ["ar", "bg", "cs", "da", "de", "el", "en", "en-AU", "en-CA", "en-NZ", "en-GB", "es", "es-ES", "es-419", "et", "fi", "fil", "fr", "fr-CA", "fr-FR", "he", "hu", "hr", "id", "it", "it-IT", "ja", "ko", "lt", "lv", "ms", "mt", "nb", "nl", "no", "pl", "pt", "pt-BR", "ro", "ru", "sk", "sl", "sv", "th", "tr", "vi", "zh", "zh-HK", "zh-TW"];

describe("the language Stripe's card form is told (plans/171, piece 2h)", () => {
  it("nothing is told for English, so an English reader sees what they saw before", () => {
    expect(stripeLocaleOf("en")).toBeUndefined();
  });

  it("nothing is told for a language Stripe does not speak", () => {
    expect(stripeLocaleOf("hi")).toBeUndefined();
  });

  it("every other language of ours is told, in a tag Stripe knows", () => {
    for (const { code } of LANGUAGES) {
      if (code === "en" || code === "hi") continue;
      expect(STRIPE_KNOWS, code).toContain(stripeLocaleOf(code));
    }
  });

  it("the two kinds of Portuguese and of Chinese each get their own", () => {
    expect([stripeLocaleOf("pt-BR"), stripeLocaleOf("pt-PT")]).toEqual(["pt-BR", "pt"]);
    expect([stripeLocaleOf("zh-Hans"), stripeLocaleOf("zh-Hant")]).toEqual(["zh", "zh-TW"]);
    expect([stripeLocaleOf("de"), stripeLocaleOf("ja"), stripeLocaleOf("nb")]).toEqual(["de", "ja", "nb"]);
  });

  it("the request form hands it to Stripe, and hands nothing where there is none", () => {
    const form = readFileSync("src/components/request-form.tsx", "utf8");
    expect(form).toContain("const locale = stripeLocaleOf(language);");
    expect(form).toContain("loadStripe(key, locale ? { locale } : undefined)");
  });
});
