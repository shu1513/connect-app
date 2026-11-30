import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasNotAllowedWord } from "./filter";

/**
 * What the filter does: the pinned version of `obscenity`, tuned for Connect (plan 60). The
 * founder's rule is "I don't want to restrict people", so little is refused. Every sentence of
 * the plan's lists is here, so a new version of the package that judges one of them differently
 * is noticed.
 */
const through = (sentences: string[]) => sentences.filter((one) => hasNotAllowedWord(one));
const refused = (sentences: string[]) => sentences.filter((one) => !hasNotAllowedWord(one));

describe("the word filter for messages (plan 60): what is refused", () => {
  it("slurs that obscenity knows", () => {
    expect(refused(["nigger", "niggers", "nigga", "you faggot", "faggots", "fag", "kike", "you chink", "chinks", "tranny", "abo", "abos", "chingchong"])).toEqual([]);
  });

  it("the slurs Connect added, as whole words, with a plural and in capitals", () => {
    expect(refused(["spic", "gook", "paki", "wetback", "beaner", "raghead", "towelhead", "shemale", "trannies"])).toEqual([]);
    expect(refused(["spics", "gooks", "pakis", "wetbacks", "beaners", "ragheads", "towelheads", "shemales", "you SPIC", "Paki!"])).toEqual([]);
    // Whole words only.
    expect(through(["a spice rack", "spicy", "the Pakistan team", "Pakistani food", "a beanery"])).toEqual([]);
  });

  it("the crude names that degrade a person", () => {
    expect(refused(["cunt", "cunts", "you CUNT", "whore", "whores", "slut", "sluts", "slutty", "cocksucker", "cocksuckers"])).toEqual([]);
  });

  it("crude words for sex acts", () => {
    expect(refused(["send me a blowjob", "handjob", "deepthroat", "gangbang", "cum", "cumshot", "cumming", "jizz", "JIZZ", "fisting", "doggystyle", "double penetration", "fingerbang"])).toEqual([]);
  });

  it("whatever the capitals and whatever stands around the word", () => {
    expect(refused(["BLOWJOB", "Well, BlowJob!", "first line\nyou slut.", "(slut)", "Hello, you SLUT"])).toEqual([]);
  });

  it("a repeated letter and a look-alike letter", () => {
    expect(refused(["sluuut", "ｓｌｕｔ"])).toEqual([]);
  });

  it("known and left alone: innocent uses of a slur that the filter cannot tell apart", () => {
    // A cigarette in the UK, a Spanish short name for Enrique, "combined with" in British English.
    expect(refused(["I am popping out for a fag", "Hola Kike", "a kitchen-cum-diner"])).toEqual([]);
  });
});

describe("the word filter for messages (plan 60): what goes through", () => {
  it("ordinary messages", () => {
    expect(through(["Looking forward to our call on Thursday!", "Hi! I am running 5 minutes late.", "Could you do Thursday at 8 pm?", "Thanks, that was the best 30 minutes ever.", ""])).toEqual([]);
  });

  it("ordinary swearing, \"fuck\" and its family included", () => {
    expect(through(["fuck", "that was fucking great", "what the fuck", "fuck off", "motherfucker", "shit", "shit happens", "that was shitty", "bullshit", "holy shit", "piss", "I am pissed off"])).toEqual([]);
    expect(through(["damn", "damn good", "what a load of crap", "ass", "a pain in the ass", "kick ass", "asshole", "arse", "bastard", "bollocks", "turd", "twat", "wanker", "what a prick", "do not be a dick", "cuck", "jerkoff"])).toEqual([]);
  });

  it("\"bitch\"", () => {
    expect(through(["bitch", "you bitch", "son of a bitch", "stop bitching", "life is a bitch"])).toEqual([]);
  });

  it("words people need to talk about real life: sex, the body, health, what can happen to a person", () => {
    expect(through(["sex", "sex education", "He is a sex therapist", "a same-sex couple", "That was sexy", "rape", "she was raped", "a rape crisis centre", "the rapist", "incest", "porn", "orgy", "hentai"])).toEqual([]);
    expect(through(["anal", "he is so anal about details", "anus", "penis", "vagina", "semen", "orgasm", "ejaculate", "masturbate", "fellatio", "dildo", "buttplug"])).toEqual([]);
  });

  it("crude body words, which are also ordinary swearing and everyday words", () => {
    expect(through(["cock", "the cock crowed", "what a cock-up", "the cockpit of the plane", "pussy", "do not be a pussy", "pussies", "my cat is a pussycat", "tits", "boobs"])).toEqual([]);
  });

  it("words with an everyday meaning or a name", () => {
    expect(through(["Je serai en retard pour notre appel", "un retard de 10 minutes", "Dick, that was a damn good call", "Mr Hooker", "E. E. Cummings", "Mrs Dykes", "Thorndyke", "a dyke by the sea", "dyke"])).toEqual([]);
    expect(through(["Rio Negro", "el gato negro", "a scat singer", "spastic colon", "spasticity", "bestial cruelty"])).toEqual([]);
  });

  it("the innocent phrases that were still refused before", () => {
    expect(through(["a prick of the needle", "a chink in the armour", "a booby prize", "great tits in the garden", "a dyke by the sea", "pasta e fagioli", "a fag end", "a cummerbund"])).toEqual([]);
  });

  it("everyday phrases that hold a word which stays refused", () => {
    expect(through(["a pinch of cumin", "She graduated magna cum laude", "Summa Cum Laude", "a chink of light", "chinks of light", "chinks in the armor", "ABO blood group", "slut-shaming", "slut shaming"])).toEqual([]);
    // Only the phrase is let through, not the word.
    expect(refused(["cum", "chink", "abo", "fag", "slut"])).toEqual([]);
  });

  it("the everyday phrases of the earlier lists", () => {
    expect(through(["shiitake mushrooms", "rapeseed oil", "a blue tit in the garden", "two blue tits", "tit for tat"])).toEqual([]);
  });

  it("a refused word inside an ordinary longer word", () => {
    expect(through(["I grew up in Scunthorpe", "a cocktail and a peacock", "I assess the class and pass", "the analysis of a document"])).toEqual([]);
  });

  it("whole numbers and email addresses: digits and symbols are not read as letters", () => {
    expect(through(["room 455", "455", "717", "room 717", "It costs 455 dollars", "order A55", "my email is jo@nus.edu.sg"])).toEqual([]);
    // So a digit in place of a letter is not caught either.
    expect(through(["5lut"])).toEqual([]);
  });

  it("other languages: the words are English", () => {
    expect(through(["merde", "puta", "Scheisse"])).toEqual([]);
  });
});

describe("the word filter for messages (plan 60): the package", () => {
  it("is pinned to one exact version", () => {
    const { dependencies } = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { dependencies: Record<string, string> };
    expect(dependencies.obscenity).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
