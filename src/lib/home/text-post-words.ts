/**
 * The sentences of a host's short text posts (plans/144-text-posts-by-hosts.md, "The words on the screen"): the
 * line she writes in, on her own page and on her home page, and what her own posts say to her; the area "posts"
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3u). Text posts are switched off by the founder's
 * switch; nothing here changes that.
 *
 * Not here, on purpose:
 *  - Why a post was not posted: the area "posts-refusals" (src/lib/posts/post-refusals.ts), which only the server says.
 *  - "Report" on someone else's post: the area "videos". The "…" itself and when a post was written: the area "feed".
 *  - A post's own words: they are the host's, and are never translated.
 *
 * `{name}`: her first name. `{count}`: a number of characters, which the sentence counts itself. `{app}`: the
 * app's name. `{note}`: the few words the founder wrote when taking a post down, shown as they were written.
 *
 * Sentences only. The functions that fill one stand below the object.
 *
 * In this folder, importing only from it, because the phone app reads it too (mobile/metro.config.js).
 */
import { say } from "./say";

export const TEXT_POST_WORDS = {
  /**
   * The grey words in the empty line, beside her photo. Only she sees it. They are all the line says (the founder,
   * 17 December 2026: nobody should have to read text to use a screen); a rule is said when she breaks it.
   */
  boxEmpty: "What's new, {name}?",
  /** The count beside "Post", once she has typed: "482 left", and past the end "3 over". */
  left: "{count, plural, one {# left} other {# left}}",
  over: "{count, plural, one {# over} other {# over}}",
  post: "Post",
  posted: "Posted. Your followers see it on their home page.",
  /** After that sentence on her home page, where her own post does not stand: the way to it on her page. */
  seePost: "See my post",

  /** Behind the "…" on one of her own posts, and the button of the box that asks first. */
  remove: "Delete",
  removeTitle: "Delete this post?",
  removeWords: "It is removed for everyone and cannot be brought back.",
  removeNo: "Keep it",
  removed: "Your post was deleted.",
  /** After "Delete" on a post that has an open report: it is gone for everyone and kept for the founder. */
  removedKept: "Your post is no longer shown. Our team still has to look at it.",
  /** A press on "Delete" that changed nothing: the post is gone already, or it was hidden or taken down in the meantime. */
  notRemoved: "This made no change. Look at your posts below to see where they stand.",

  /** On her own page, on a post that three reports have hidden until the founder has looked (greyed, only she sees it). */
  waiting: "Not shown. Our team is looking at this post.",
  /** On her own page, on a post the founder took down (greyed, only she sees it). */
  takenDown: "Removed by {app}: {note}",
  onlyYou: "Only I see this.",

  /** In the phone apps: a press on "Post" whose answer never arrived. */
  notKnown: "We could not confirm that. Your words are still here. Look at your page before you post again.",
} as const;

export type TextPostWords = typeof TEXT_POST_WORDS;

/** What a writer below says with: the area's sentences in the reader's language, and the language. English when a caller hands none. */
export type PostsSaid = { words: TextPostWords; language: string };
export const POSTS_ENGLISH: PostsSaid = { words: TEXT_POST_WORDS, language: "en" };

/**
 * The count beside "Post": nothing while nothing is written, then how many characters are left ("482 left"), red
 * from `redFrom` left down, and past the end how many are too many ("3 over"). `has` is the length by the server's
 * reading, `max` the most a post may hold.
 */
export function countSaidOf(has: number, max: number, redFrom: number, said: PostsSaid = POSTS_ENGLISH): { words: string; red: boolean } | null {
  if (has <= 0) return null;
  const left = max - has;
  return left < 0 ? { words: say(said.words.over, { count: -left }, said.language), red: true } : { words: say(said.words.left, { count: left }, said.language), red: left <= redFrom };
}

/** "What's new, Hana?": she is asked by her first name. `name`: her whole name as her page shows it. */
export const boxEmptySaid = (name: string, said: PostsSaid = POSTS_ENGLISH): string => say(said.words.boxEmpty, { name: name.trim().split(/\s+/)[0] ?? name }, said.language);

/** "Removed by Creator Blvd: advertising another service". `note` is shown as the founder wrote it. */
export const takenDownSaid = (app: string, note: string, said: PostsSaid = POSTS_ENGLISH): string => say(said.words.takenDown, { app, note }, said.language);
