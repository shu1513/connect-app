/**
 * The language Stripe's own card form is told to speak
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2h): Stripe's `locale`, for `loadStripe` and for
 * `<Elements>`.
 *
 * Stripe knows its own list of languages (`StripeElementLocale` in @stripe/stripe-js), and only a tag out of that
 * list is ever handed to it. Nothing is handed for English, so an English reader sees exactly what they saw before:
 * Stripe then goes by the browser's own language, as it always has. Nothing is handed either for a language Stripe
 * does not speak (Hindi).
 *
 * Stripe's own messages (a card number that is too short, a bank's "no") are shown as Stripe says them.
 *
 * Plain, and safe for the browser: it imports types only.
 */
import type { StripeElementLocale } from "@stripe/stripe-js";
import type { Language } from "@/lib/home/languages";

const TOLD: Partial<Record<Language, StripeElementLocale>> = {
  de: "de",
  fr: "fr",
  es: "es",
  it: "it",
  "pt-BR": "pt-BR",
  // Stripe's plain "pt" is the Portuguese of Portugal; Brazil's has its own tag.
  "pt-PT": "pt",
  // Stripe's plain "zh" is written in simplified characters; "zh-TW" in traditional ones.
  "zh-Hans": "zh",
  "zh-Hant": "zh-TW",
  ja: "ja",
  ko: "ko",
  nl: "nl",
  pl: "pl",
  tr: "tr",
  id: "id",
  ar: "ar",
  sv: "sv",
  da: "da",
  nb: "nb",
  fi: "fi",
  el: "el",
  cs: "cs",
  hu: "hu",
  ro: "ro",
};

/** Stripe's tag for one of our languages, or undefined where Stripe is told nothing (English, and a language it does not speak). */
export function stripeLocaleOf(language: Language): StripeElementLocale | undefined {
  return TOLD[language];
}
