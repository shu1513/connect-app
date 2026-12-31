/**
 * What the calendar of a host's hours says, in the language of the page being made
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3m). The calendar runs in the browser, which holds
 * no translations: the page that draws it asks here and hands the answer on,
 * `<HoursGrid said={await hoursGridSaid()} … />`.
 *
 * For the server only: it reads the reader's language and the translation files.
 */
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { type HoursGridSaid, hoursGridSaidOf } from "./booking/hours-grid-web-words";

export async function hoursGridSaid(): Promise<HoursGridSaid> {
  const language = await viewerLanguage();
  return hoursGridSaidOf(
    { grid: words(language, "hours-grid"), hours: words(language, "hours"), terms: words(language, "hours-terms"), time: words(language, "time"), calendar: words(language, "home-calendar"), signIn: words(language, "sign-in"), notify: words(language, "notify"), cards: words(language, "cards"), lists: words(language, "lists") },
    language,
  );
}
