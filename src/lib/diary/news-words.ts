/**
 * The diary of a host's project where it shows outside the project's own pages
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k): "News from my hosts" on the home page,
 * and what a picture of a diary says to someone who cannot see it (src/components/diary-picture.tsx).
 *
 * **Only the website says these.** The phone stores do not allow a project in the apps, so this file lives in a
 * folder of its own, out of the reach of the apps' bundler (mobile/metro.config.js reads src/lib/home,
 * src/lib/app-door, src/lib/connection and src/words), its area, "diary-news", is not one the apps carry, and no
 * file of the door for the phone apps reads it (src/lib/contributions/contribution-words.test.ts holds all three).
 *
 * Not here, because a sentence stands once: "Read the diary", the link under a post, is the word of the project's
 * box on a host's public page (the area "project-diary", which only the website reads too).
 *
 * What goes into a blank: a host's name and a project's name. "<b>…</b>": words to stress.
 *
 * Sentences only. Imports nothing.
 */
export const DIARY_NEWS_WORDS = {
  /** The heading of the box on the home page. */
  title: "News from my hosts",
  /** Who wrote a post, and in which project. */
  inProject: "<b>{host}</b> in {project}",
  /** A picture of a post, for someone who cannot see it. */
  picture: "A picture from this post",
} as const;
export type DiaryNewsWords = typeof DIARY_NEWS_WORDS;
