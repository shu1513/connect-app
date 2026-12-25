/**
 * The sentences of "Suggested hosts" on the home page (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2b), on the website and in the phone apps. What a card says of a host (her price, "Available now", her
 * languages) is in ./host-card-words.ts.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { say } from "./say";

export const SUGGESTED_WORDS = {
  title: "Suggested hosts",
  /** The cards after the first three are behind this: "Show 3 more". */
  showMore: "Show {count, plural, one {# more} other {# more}}",
  whyTitle: "Why these hosts?",
  /** Under "Why these hosts?", the same for everyone: what the row says about itself. Never why one host is there. */
  why: "These are hosts you do not follow and have not called, who have open times. Being free sooner adds points. Hosts followed by people who follow the same hosts as you get points too, more for more people; a person counts double when a paid call is part of that link. Good ratings count a little. Two places are kept for hosts who have been shown less often. You get new suggestions each day. A host you have seen on two days without opening their page rests for about two weeks; one whose page you opened can be suggested again. The X hides a host for good. New videos of suggested hosts can appear among the videos of the hosts you follow, marked \"Suggested\".",
  /** `<when></when>`: the day and time, written by the person's own device. */
  nextOpen: "Next open time: <when></when>",
  /** What a screen reader says for the X on a card. */
  hide: "Hide {name} from my suggestions",
  /** What the website shows when the pointer rests on the X. */
  hideTitle: "Hide this suggestion",
  hidden: "Hidden. You will not be suggested this host again. You can still find them with the search.",
  notHidden: "Something went wrong. Nothing was changed. Please try again.",
} as const;

/** "Show 3 more". */
export function showMoreSaid(words: typeof SUGGESTED_WORDS, count: number, language: string): string {
  return say(words.showMore, { count }, language);
}

/** What a screen reader says for the X on a host's card. */
export function hideSaid(words: typeof SUGGESTED_WORDS, name: string, language: string): string {
  return say(words.hide, { name }, language);
}
