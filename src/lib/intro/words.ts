/**
 * Every sentence about a host's introduction video (plans/136-host-intro-video.md), in one place:
 * the website and the phone apps say the same.
 *
 * The sentences a host or a visitor reads stand in the area "intro" (./intro-words.ts;
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e), and every screen says them in the reader's
 * language: `introOutcomeSaid` here chooses and fills the one a press on "Save" answers. `INTRO_WORDS` is the same
 * list in English, word for word, under the names it had (the check scripts read it), with what only the founder
 * reads, which stays English.
 */
import { ACCOUNT_WORDS } from "@/lib/account/account-words";
import { ACCOUNTS_WORDS } from "@/lib/home/accounts-words";
import { APP_NAME } from "@/lib/home/app-name";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { FRAME_WORDS } from "@/lib/home/frame-words";
import { say } from "@/lib/home/say";
import { INTRO_VIDEO_WORDS, type IntroVideoWords } from "./intro-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";

export type SaveOutcome =
  | "saved"
  /** What she pasted is no link to a YouTube video. */
  | "bad_link"
  /** She has no confirmed YouTube channel. */
  | "no_channel"
  /** Her channel is from the days of a code in the bio: Connect holds no lasting number for it. */
  | "needs_sign_in"
  | "no_video"
  | "other_channel"
  | "no_embedding"
  | "for_kids"
  /** Staff took this very video down before, as a post or as an intro. */
  | "taken_down"
  /** She asked too often within the hour. */
  | "limit"
  /** YouTube could not be asked, or its answer could not be read. */
  | "try_later"
  /** Connect's own YouTube key is not set. */
  | "not_open";

/** Which sentence of the area "intro" each outcome of "Save" is said with. */
const OUTCOME_SENTENCE = {
  saved: "saved",
  bad_link: "badLink",
  no_channel: "noChannel",
  needs_sign_in: "needsSignIn",
  no_video: "noVideo",
  other_channel: "otherChannel",
  no_embedding: "noEmbedding",
  for_kids: "forKids",
  taken_down: "takenDown",
  limit: "limit",
  not_open: "notOpenYet",
  try_later: "tryLater",
} as const satisfies Record<SaveOutcome, keyof IntroVideoWords>;

/** The button "Connect my YouTube" as a screen says it: the sentences that name it quote it from here. */
export const connectYouTubeSaid = (accounts: Pick<typeof ACCOUNTS_WORDS, "connect">, language: string): string => say(accounts.connect, { network: "YouTube" }, language);

/**
 * After a press on "Save": what became of it, in the reader's language. `name` is her channel's @name without the
 * @. `words` and `accounts` are the areas "intro" and "accounts" in that language (English when left out).
 */
export function introOutcomeSaid(outcome: SaveOutcome, name: string, words: IntroVideoWords = INTRO_VIDEO_WORDS, accounts: Pick<typeof ACCOUNTS_WORDS, "connect"> = ACCOUNTS_WORDS, language: string = "en"): string {
  const key = OUTCOME_SENTENCE[outcome];
  return say(words[key] as string, { name, app: APP_NAME, button: buttonInside(words[key] as string, INTRO_VIDEO_WORDS[key] as string, accounts, language) }, language);
}

/**
 * The button's name where it stands INSIDE a sentence ('Press "Connect my YouTube" once more.'): it follows that
 * sentence, so it stays English while the sentence still waits for its translation.
 */
const buttonInside = (sentence: string, english: string, accounts: Pick<typeof ACCOUNTS_WORDS, "connect">, language: string): string =>
  sentenceLanguage(sentence, english, language as Language) === language ? connectYouTubeSaid(accounts, language) : connectYouTubeSaid(ACCOUNTS_WORDS, ENGLISH);

/** In the phone apps, for a channel from the days of a code in the bio: where the button is pressed once more. */
export const needsSignInAppSaid = (words: Pick<IntroVideoWords, "needsSignInApp">, accounts: Pick<typeof ACCOUNTS_WORDS, "connect">, language: string): string =>
  say(words.needsSignInApp, { app: APP_NAME, button: buttonInside(words.needsSignInApp, INTRO_VIDEO_WORDS.needsSignInApp, accounts, language) }, language);

export const INTRO_WORDS = {
  title: INTRO_VIDEO_WORDS.title,
  navigation: INTRO_VIDEO_WORDS.navigation,
  about: INTRO_VIDEO_WORDS.about,
  linkLabel: INTRO_VIDEO_WORDS.linkLabel,
  linkHint: INTRO_VIDEO_WORDS.linkHint,
  // Three small words that stand in another area already: the Account page's "Save", "Remove" of "My cards", the frame's "Hosting".
  save: ACCOUNT_WORDS.save,
  remove: CARDS_WORDS.remove,
  /** On her Hosting page, while she has one. */
  isSet: INTRO_VIDEO_WORDS.isSet,
  seePage: INTRO_VIDEO_WORDS.seePage,
  /** A host with no YouTube channel (the founder, 15 December 2026: she is invited to connect one). */
  connectFirst: INTRO_VIDEO_WORDS.connectFirst,
  connectNotOpen: INTRO_VIDEO_WORDS.connectNotOpen,
  notOpen: INTRO_VIDEO_WORDS.notOpen,

  /** After a press on "Save" or "Remove". `name` is her channel's @name without the @. */
  outcome: (outcome: SaveOutcome, name: string): string => introOutcomeSaid(outcome, name),
  removed: INTRO_VIDEO_WORDS.removed,

  /** On her public page. */
  play: (name: string) => say(INTRO_VIDEO_WORDS.play, { name }, "en"),
  frameTitle: (name: string) => say(INTRO_VIDEO_WORDS.frameTitle, { name }, "en"),
  /** Only she reads this, on her own page, when YouTube's player says the video cannot be played. */
  ownCannotPlay: INTRO_VIDEO_WORDS.ownCannotPlay,
  toHosting: FRAME_WORDS.hosting,
  /** The same in the phone apps, where the part is on her accounts screen. */
  ownCannotPlayApp: INTRO_VIDEO_WORDS.ownCannotPlayApp,
  needsSignInApp: needsSignInAppSaid(INTRO_VIDEO_WORDS, ACCOUNTS_WORDS, "en"),
  /** In the phone apps, where an account is connected on the website. */
  connectFirstApp: say(INTRO_VIDEO_WORDS.connectFirstApp, { app: APP_NAME }, "en"),

  /** The founder's pages: English, as only the founder reads them. */
  staffTitle: "Hosts' intro videos",
  staffAbout: `One YouTube video of a host's own channel, at the top of her ${APP_NAME} page. "Remove" takes it off her page, and that video cannot be saved again. She is not told, and she can save another one.`,
  staffRemoved: "That intro video is no longer on her page.",
  staffGone: "That host has no intro video (any more). Nothing was changed.",
} as const;
