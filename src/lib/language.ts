/**
 * The language of the page being made (plans/171-the-app-in-your-language.md).
 *
 * In this order: the language the person chose themselves; else what their browser says; else
 * English. A language the founder has not opened counts as English, except for a founder's
 * account that chose it.
 *
 * A signed-out person's choice is in a cookie the small link writes. It counts on that browser
 * until the account they are signed in to has a choice of its own. A cookie may name a language
 * that is still closed: that is how the founder looks at the sign-up and sign-in pages in it (the
 * founder's page writes it; those pages send a signed-in person away). Someone who writes such a
 * cookie by hand sees an unfinished translation in their own browser, and nothing else.
 *
 * Nothing is written here. Asked once for each page, however many parts of it ask.
 */
import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { ENGLISH, isLanguage, languageInEffect, LANGUAGES, tagsOf, type Language } from "./home/languages";
import { LANGUAGE_COOKIE, languageOfAsker } from "./language-kept";
import { switches } from "./safety/switches";
import { getSignedIn } from "./session";

const EVERY: readonly string[] = LANGUAGES.map((language) => language.code);

/** The founder's list, read at most once for a page. */
const openNow = cache(async () => (await switches()).openLanguages);

export const viewerLanguage = cache(async (): Promise<Language> => {
  const found = await getSignedIn();
  const person = found && !found.closed ? found : null;
  const tags = tagsOf((await headers()).get("accept-language"));
  const cookie = (await cookies()).get(LANGUAGE_COOKIE)?.value ?? null;
  const own = person?.kept.languageChosen ? person.kept.language : null;
  // Someone who would read English even with every language open is the usual case: the founder's list is not read for them.
  if (languageInEffect({ chosen: own ?? cookie, tags, open: EVERY }) === ENGLISH) return ENGLISH;
  const open = await openNow();
  if (isLanguage(own)) return languageOfAsker({ person, tags, open });
  return languageInEffect({ chosen: cookie, tags, open, founder: true });
});
