/**
 * How a sentence of an email is filled for the ONE person who receives it
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5b): the sentences are in ./email-words.ts.
 *
 *   const C = bookingEmailTo(customer, said);          // `said`: the customer's words (./email-said.ts)
 *   C.say("bookedFor", (inside) => ({ minutes: 30, name: hostName, when: inside.when(booking.startsAt) }))
 *
 * What is put INSIDE a sentence follows that sentence: a moment is written in the receiver's time zone and in the
 * sentence's own language, and a stand-in for a name that cannot be written ("your host") likewise. While a
 * sentence still waits in English for its translation, its day and its stand-in are English too, so nobody reads
 * "Your call on Dienstag, 1. Dezember um 02:15" (`momentInSentence`, src/lib/moment-written.ts; `nameIn`,
 * src/lib/home/person-words.ts). That is why a blank's value is asked of `inside`, which knows the sentence.
 *
 * Plain functions: nothing here reads the list of areas or the database. (The file `whenFor` lives in opens the
 * database, so a test of this file stands in for "@/db", as the tests of the moment's own file do.)
 */
import { ENGLISH, type Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { say, type BlanksOf, type HasBlanks } from "@/lib/home/say";
import { MEMBER_TIME_WORDS } from "@/lib/membership/time-sentences";
import { momentInSentence, type MomentForm } from "@/lib/moment-written";
import { BOOKING_EMAIL, BOOKING_EMAIL_TERMS, type BookingEmailTerms, type BookingEmailWords } from "./email-words";

/** Whose email it is: only the time zone saved on their account is read (none saved: New York). */
type Receiver = { timeZone: string | null };

/** What fills a blank of one sentence, written as that sentence needs it. */
export type InsideSentence = {
  /** A moment, in the receiver's time zone and the sentence's language. No form: "Tuesday, December 1 at 2:15 AM EST". */
  when: (moment: Date, form?: MomentForm) => string;
  /** A person: their name as it is, or the stand-in for a name that cannot be written, in the sentence's language. */
  name: (name: NameIn) => string;
};

/** A sentence with blanks must be handed their values; one without takes none. */
type ValuesFor<Sentence extends string> = HasBlanks<Sentence> extends true ? [values: (inside: InsideSentence) => BlanksOf<Sentence>] : [];

/**
 * The sentences of one area for one receiver: asked for by name, filled, in the receiver's language.
 * `said`: the area as the receiver's words have it; `english`: the same object as written in the code.
 */
export function sentencesFor<Words extends Record<string, string>>(said: Words, english: Words, receiver: Receiver, language: Language) {
  return <Name extends keyof Words & string>(name: Name, ...[values]: ValuesFor<Words[Name]>): string => {
    const sentence = said[name];
    const inside: InsideSentence = {
      when: (moment, form) => momentInSentence(receiver, moment, sentence, english[name], language, form),
      name: (person) => nameIn(person, sentence, english[name], language),
    };
    return say(sentence, (values ? values(inside) : {}) as BlanksOf<Words[Name]>, language);
  };
}

/**
 * The two areas of these emails in one receiver's language. `two`: the sentence that puts two whole sentences into
 * one paragraph ("{first} {second}"), which stands once, in the area "member-time". `language`: theirs, for the
 * forms a number chooses.
 */
export type BookingEmailSaid = { words: BookingEmailWords; terms: BookingEmailTerms; two: typeof MEMBER_TIME_WORDS.two; language: Language };

/** The same in English: for a caller that names no language, and for the tests that hold the English to the letter. */
export const ENGLISH_BOOKING_EMAIL: BookingEmailSaid = { words: BOOKING_EMAIL, terms: BOOKING_EMAIL_TERMS, two: MEMBER_TIME_WORDS.two, language: ENGLISH };

/**
 * Everything one receiver's email is written with: `say` for a sentence of the area "booking-email", `term` for
 * one of "booking-email-terms", and `together` for a paragraph of whole sentences that are chosen one by one.
 */
export function bookingEmailTo(receiver: Receiver, said: BookingEmailSaid) {
  return {
    language: said.language,
    /** The area "booking-email" as the receiver's words have it, for a function that picks a sentence itself (`hourReminderSubject`). */
    words: said.words,
    say: sentencesFor(said.words, BOOKING_EMAIL, receiver, said.language),
    term: sentencesFor(said.terms, BOOKING_EMAIL_TERMS, receiver, said.language),
    /** Whole sentences, one after the other, as one paragraph. */
    together: (...sentences: string[]): string => sentences.reduce((first, second) => say(said.two, { first, second }, said.language)),
  };
}

export type BookingEmailTo = ReturnType<typeof bookingEmailTo>;
