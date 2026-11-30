/**
 * The word filter for messages between a host and a customer (plans/60-message-word-filter.md).
 *
 * A message in which this finds a word is not sent (`sendMessage`), and the sender is told so.
 * This is the "method for filtering objectionable material" that Apple's rule 1.2 asks of an app
 * in which people write to each other.
 *
 * The base is not Connect's own: it is the English dataset and the recommended English
 * transformers of the open-source package `obscenity` (MIT licence, by jo3-l). It runs here, on
 * the server: no outside service, no AI. Its version is pinned in package.json, because a newer
 * one can judge a word differently: raise it on purpose, and run the tests beside this file when
 * you do.
 *
 * It is tuned here, in this one file and with obscenity's own means. The founder's rule is "I
 * don't want to restrict people": a host and a customer are adults who booked a paid call, and
 * report and block are there for anything abusive. So only what is almost never part of a natural,
 * friendly conversation is refused: slurs, the crude names that degrade a person ("cunt", "slut",
 * "whore"), and crude words for sex acts ("blowjob"). When in doubt, a word goes through.
 *
 *   - TAKEN_OFF: words of its dataset that Connect does not refuse. Most of it.
 *   - LET_THROUGH: everyday phrases it would refuse because they hold a word that stays refused.
 *   - ADDED: slurs and words it does not know, as whole words.
 *   - Digits and symbols are not read as letters (see `steps` below).
 */
import { DataSet, type EnglishProfaneWord, englishDataset, englishRecommendedBlacklistMatcherTransformers, englishRecommendedWhitelistMatcherTransformers, pattern, RegExpMatcher } from "obscenity";

const TAKEN_OFF: EnglishProfaneWord[] = [
  // Ordinary swearing: "that was fucking great", "shit happens", "life is a bitch", "don't be a dick".
  "fuck",
  "shit",
  "piss",
  "ass",
  "arse",
  "bastard",
  "bollocks",
  "turd",
  "bitch",
  "twat",
  "wank",
  "prick",
  "dick",
  "cuck",
  "jerk off",
  // Words people need to talk about real life: the body, health, sex, and what can happen to a person.
  "sex",
  "rape",
  "anal",
  "anus",
  "penis",
  "vagina",
  "semen",
  "boob",
  "tit",
  "cock",
  "pussy",
  "orgasm",
  "ejaculate",
  "masturbate",
  "fellatio",
  "incest",
  "porn",
  "orgy",
  "hentai",
  "bestiality",
  "dildo",
  "buttplug",
  // Words with an everyday meaning or a name: French "en retard" (late), Spanish "negro" (black), a medical term
  // ("spastic colon"), "scat singing", a sea wall and the surnames Dyke and Hooker.
  "retard",
  "negro",
  "spastic",
  "scat",
  "dyke",
  "hooker",
];

/** Each is let through wherever it stands inside a message, capitals or not. The word by itself stays refused. */
const LET_THROUGH = [
  "cum laude",
  "cumin",
  "cummings",
  "cummerbund",
  "chink of",
  "chink in",
  "chinks of",
  "chinks in",
  "abo blood",
  "fag end",
  "fagioli",
  "slut-sham",
  "slut sham",
];

/**
 * Whole words only: "|" is the edge of a word, "[s]" an "s" that may be there. A doubled letter is
 * written once where obscenity folds it before it looks ("jizz" is looked for as "jiz", "trannies"
 * as "tranies"); "s" and "o" may stand twice.
 */
const ADDED = [
  pattern`|spic[s]|`,
  pattern`|gook[s]|`,
  pattern`|paki[s]|`,
  pattern`|wetback[s]|`,
  pattern`|beaner[s]|`,
  pattern`|raghead[s]|`,
  pattern`|towelhead[s]|`,
  pattern`|shemale[s]|`,
  pattern`|tranies|`,
  pattern`|jiz|`,
  // obscenity found this one through "cock", which is taken off.
  pattern`|cocksucker[s]|`,
];

const words = new DataSet<{ originalWord: EnglishProfaneWord }>()
  .addAll(englishDataset)
  .removePhrasesIf((phrase) => phrase.metadata !== undefined && TAKEN_OFF.includes(phrase.metadata.originalWord))
  .addPhrase((phrase) => ADDED.reduce((all, one) => all.addPattern(one), phrase))
  .build();

/**
 * What obscenity does to a text before it looks for words: its recommended steps, without the
 * second one ("leet speak"). That step reads digits and symbols as letters, which refused whole
 * numbers ("room 455" as "ass", "717" as "tit") and some email addresses ("@" as "a"). Without it
 * a digit or a symbol in place of a letter ("5lut") is not caught; capitals, look-alike letters
 * and repeated letters ("sluuut") still are.
 */
const steps = englishRecommendedBlacklistMatcherTransformers.filter((_, place) => place !== 1);

const matcher = new RegExpMatcher({
  ...words,
  whitelistedTerms: [...(words.whitelistedTerms ?? []), ...LET_THROUGH],
  blacklistMatcherTransformers: steps,
  whitelistMatcherTransformers: englishRecommendedWhitelistMatcherTransformers,
});

/** Whether a text holds a word that Connect does not allow in a message. */
export function hasNotAllowedWord(text: string): boolean {
  return matcher.hasMatch(text);
}
