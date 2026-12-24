/**
 * The words of the welcome step (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b): the
 * last step of signing up for someone who came in with Google or Facebook, and the one screen a person sees
 * again when a document they accepted has a new version (plans/46-agreements-live.md, plans/91).
 *
 * The sentence beside the button names the button's own words and each document: `{button}` is filled with
 * the button's words in the same language, so the two can never disagree, and each document's name is a link
 * by its place (`<first>`, `<second>`…). For up to three documents the sign-up page's own sentences are said
 * (src/lib/home/sign-in-words.ts, `agreeOne` to `agreeThree`); the ones here are for four, and for "the
 * updated …".
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { say } from "./say";

export const WELCOME_WORDS = {
  // The last step of signing up.
  lastTitle: "One last step",
  lastIntro: "Welcome, {name}. Your email address is confirmed.",
  lastButton: "Finish sign-up",
  // The general documents have a new version.
  termsTitle: "We have updated our terms",
  termsIntro: "{name}, please read the current terms and accept them to carry on.",
  termsButton: "Accept the updated terms",
  // The Host Agreement alone has one.
  hostTitle: "We have updated the Host Agreement",
  hostIntro: "{name}, please read the new version and accept it to carry on.",
  hostButton: "Accept the new version",

  agreeFour: 'By pressing "{button}" you agree to the <first>{first}</first>, the <second>{second}</second>, the <third>{third}</third> and the <fourth>{fourth}</fourth>.',
  updatedOne: 'By pressing "{button}" you agree to the updated <first>{first}</first>.',
  updatedTwo: 'By pressing "{button}" you agree to the updated <first>{first}</first> and the <second>{second}</second>.',
  updatedThree: 'By pressing "{button}" you agree to the updated <first>{first}</first>, the <second>{second}</second> and the <third>{third}</third>.',
  updatedFour: 'By pressing "{button}" you agree to the updated <first>{first}</first>, the <second>{second}</second>, the <third>{third}</third> and the <fourth>{fourth}</fourth>.',

  // What can be wrong, the same on the website and in the app.
  boxes: "Please tick the box to continue.",
  changed: "The documents changed while this page was open. Please read them again.",

  notYou: "Not you?",
} as const;

export type WelcomeWords = typeof WELCOME_WORDS;

/** Which of the three the step is for one person: the last step of signing up, updated terms, or an updated Host Agreement alone. */
export type WelcomeKind = "last" | "terms" | "host";

/** `owes`: what the person is asked to accept. `returning`: they accepted an older version of the terms before. */
export function welcomeKind(owes: { general: boolean; hostAgreement: boolean }, returning: boolean): WelcomeKind {
  if (!owes.general && owes.hostAgreement) return "host";
  return returning ? "terms" : "last";
}

/**
 * The step's own words for one person. `adult`: whether the tick "I am 18 or older" is asked for (not of a host who
 * is only asked for a new Host Agreement: she ticked it when she signed up). `updated`: whether the sentence
 * beside the button says "the updated …".
 */
export function welcomeSaid(words: WelcomeWords, kind: WelcomeKind, name: string, language: string): { title: string; intro: string; button: string; adult: boolean; updated: boolean } {
  if (kind === "host") return { title: words.hostTitle, intro: say(words.hostIntro, { name }, language), button: words.hostButton, adult: false, updated: true };
  if (kind === "terms") return { title: words.termsTitle, intro: say(words.termsIntro, { name }, language), button: words.termsButton, adult: true, updated: true };
  return { title: words.lastTitle, intro: say(words.lastIntro, { name }, language), button: words.lastButton, adult: true, updated: false };
}

/** The sentences beside the button, by how many documents they name (one to four). `plain`: the sign-up page's own three. */
export function agreeingSentences(words: WelcomeWords, plain: { agreeOne: string; agreeTwo: string; agreeThree: string }, updated: boolean): readonly string[] {
  return updated ? [words.updatedOne, words.updatedTwo, words.updatedThree, words.updatedFour] : [plain.agreeOne, plain.agreeTwo, plain.agreeThree, words.agreeFour];
}
