/**
 * The sentences of finding a host (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2b): the
 * website's search page and its box, the phone apps' Search screen, and what the server answers a search with,
 * for the website and the apps alike. The functions that fill a sentence stand beside the object.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { say } from "./say";

export const SEARCH_WORDS = {
  /** The name of the page and of the apps' screen; the link to it in the website's top bar says the same. */
  title: "Find a host",
  /** What a screen reader says for the website's box. */
  label: "Name, handle, or social media name",
  /** The grey words in the website's box. */
  placeholder: "Search creator by name or @handle",
  /** What stands over the apps' box. */
  appLabel: "Name, @handle, or Instagram, TikTok or YouTube name",
  /** The button beside the box. */
  button: "Search",
  /** Something was typed, and too little to search for. */
  tooShort: "Type at least {min, plural, one {# letter or number} other {# letters or numbers}}.",
  nobody: "Nobody found. Check the spelling, or try their handle or social media name.",
  /** Under a full list: there may be more hosts than are shown. */
  more: "Showing the {count, plural, one {# best match} other {# best matches}}. Type more to narrow it down.",
  /** The heading over the short list of hosts, on the visitor's front page and on the apps' Search screen (plans/75, choice Z). */
  exploreTitle: "Hosts to explore",
} as const;

/** "Type at least 2 letters or numbers." */
export function tooShortSaid(words: typeof SEARCH_WORDS, min: number, language: string): string {
  return say(words.tooShort, { min }, language);
}

/** "Showing the 20 best matches. Type more to narrow it down." */
export function moreSaid(words: typeof SEARCH_WORDS, count: number, language: string): string {
  return say(words.more, { count }, language);
}
