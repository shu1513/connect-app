/**
 * The functions that pick and fill a sentence of a project's pages
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k, first half). The sentences themselves
 * stand in ./words.ts and ./terms.ts; a page hands them over as its reader's language says them.
 *
 * No database and no network, so every line can be tested on its own. Only the website's pages read this file:
 * the phone apps show nothing of a project.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { PICTURE, PROJECT } from "./rules";
import { PROJECT_TERMS, type ProjectTerms } from "./terms";
import { PROJECT_WORDS, type ProjectDiaryWords, type ProjectWords } from "./words";

/**
 * The note a post carries when the app itself hid it, because one of its pictures was locked
 * (./picture-steps.ts writes it). It is saved in English, as it always was: text the database keeps stays
 * English (plans/171, part 4). Her page knows the note by this constant and says its sentence in her language.
 */
export const PICTURE_REMOVED_NOTE = say(PROJECT_WORDS.pictureRemovedNote, { app: APP_NAME }, "en");

/**
 * A hidden post's note, for a sentence written in `inside`: the app's own note in that language, and a note the
 * app's people typed as they typed it.
 */
export function hiddenNoteSaid(note: string, said: ProjectWords, inside: Language): string {
  if (note !== PICTURE_REMOVED_NOTE || inside === ENGLISH) return note;
  return say(said.pictureRemovedNote, { app: APP_NAME }, inside);
}

/** On a hidden post in her list: "Hidden by …: nobody else can see this post. "…" You can remove it." */
export function hiddenLine(note: string | null, said: ProjectWords, language: Language): string {
  if (!note) return say(said.hidden, { app: APP_NAME }, language);
  return say(said.hiddenNoted, { app: APP_NAME, note: hiddenNoteSaid(note, said, sentenceLanguage(said.hiddenNoted, PROJECT_WORDS.hiddenNoted, language)) }, language);
}

/** Why a post cannot be changed right now, or null when it can: the app's people hid it, or its project has ended. Removing is always possible. */
export function fixedLine(post: { hidden: boolean; note: string | null }, running: boolean, said: ProjectWords, language: Language): string | null {
  if (post.hidden) {
    if (!post.note) return say(said.post.hidden, { app: APP_NAME }, language);
    return say(said.post.hiddenNoted, { app: APP_NAME, note: hiddenNoteSaid(post.note, said, sentenceLanguage(said.post.hiddenNoted, PROJECT_WORDS.post.hiddenNoted, language)) }, language);
  }
  return running ? null : said.post.ended;
}

/** Where a list of her posts is empty: on a later page, in an earlier project, in her running one. */
export function noPostsLine(page: number, earlier: boolean, said: ProjectWords): string {
  return page > 1 ? said.noOlder : earlier ? said.noneLeft : said.nothingYet;
}

/** What the form a post is written with says by itself. Plain texts, so the form can run in the browser. */
export type PostFormSaid = { notSaved: string; text: string; links: string; linkLabels: string[]; plainText: string };

export function postFormSaid(said: ProjectWords, language: Language): PostFormSaid {
  return {
    notSaved: said.form.notSaved,
    text: say(said.form.text, { max: PROJECT.postTextMax }, language),
    links: say(said.form.links, { most: PROJECT.linksMax }, language),
    linkLabels: Array.from({ length: PROJECT.linksMax }, (_, index) => say(said.form.link, { place: index + 1 }, language)),
    plainText: said.form.plainText,
  };
}

/** "This post has its 4 pictures. Remove one to add another." */
export function fullLine(said: ProjectWords, language: Language): string {
  return say(said.post.full, { most: PICTURE.perPost }, language);
}

/** A visitor's own contribution, as the words of the link to its page. `money`: how an amount is written, the same everywhere. */
export function ownLine(own: { is: "monthly"; amountCents: number; paused: boolean } | { is: "card_step" }, money: (cents: number) => string, said: ProjectDiaryWords, language: Language): string {
  if (own.is !== "monthly") return said.own.finish;
  return say(own.paused ? said.own.paused : said.own.monthly, { amount: money(own.amountCents) }, language);
}

/** At the foot of a diary: for a visitor who can report a post, and for everyone else. */
export function wrongLine(canReport: boolean, supportEmail: string, said: ProjectDiaryWords, language: Language): string {
  return say(canReport ? said.wrongReport : said.wrong, { supportEmail }, language);
}

/**
 * On the Hosting page, for a host with a project, before she changes her country or starts a move: what being
 * based in one of the six countries of plans/78 does to her project. `six`: those countries in a row, written in
 * the language it is asked for (`six` of src/lib/profiles/country-lines.ts): the language of this sentence, so
 * that it is never half one language and half another.
 */
export function moveNoteSaid(terms: ProjectTerms, six: (inside: Language) => string, language: Language): string {
  return say(terms.moveNote, { countries: six(sentenceLanguage(terms.moveNote, PROJECT_TERMS.moveNote, language)) }, language);
}
