/**
 * What a person is called where a name cannot be said, and the one heading of a host's notes about a person, in a
 * person's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3a).
 *
 * A stand-in is its own sentence for each place it can take: at the start of a sentence ("This customer") and in
 * the middle of one ("this customer"). No code turns one into the other: a capital letter is not made the same
 * way in every language, and German keeps it everywhere.
 *
 * Only the stand-ins that no area held before are here. Part 2 already has "the host", "the customer" and "The
 * customer" (the area "call"), "The host" (the area "room"), "This host" (the area "request") and "A host" (the
 * area "following"): `standIns` (src/words/stand-ins.ts) hands all of them together, in the reader's language.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { sentenceLanguage } from "./day-names";
import type { Language } from "./languages";
import { say } from "./say";

export const PERSON_WORDS = {
  /** In place of a customer's name that may not be shown (it holds an email address): as a heading. */
  aCustomer: "A customer",
  /** The same inside a sentence, a button or a title: "Message this customer". */
  thisCustomer: "this customer",
  /** The same at the start of a sentence: "This customer is not taking messages right now." */
  thisCustomerFirst: "This customer",
  /** In place of a host's name that may not be shown, inside a sentence: "Message this host". */
  thisHost: "this host",
  /** In place of the name of the other person of a call, whoever that is, inside a sentence. */
  theOther: "the other person",
  /** The same at the start of a sentence. */
  theOtherFirst: "The other person",
  /** In place of a member's name, inside a sentence. */
  theMember: "the member",
  /** The same at the start of a sentence. */
  theMemberFirst: "The member",
  /** The heading of a host's own notes about one person, wherever they are shown: "My notes with Sam". */
  notesWith: "My notes with {name}",
} as const;
export type PersonWords = typeof PERSON_WORDS;

/**
 * A person, a host or a project as they are named INSIDE a sentence: a name as it is, or, where no name can be
 * said, a function that gives the stand-in ("this customer", "the host", "your host") in the language it is asked
 * for. A stand-in follows the sentence it stands in: while that sentence still waits in English for its
 * translation, the stand-in is English too, so nobody reads "Message diesen Kunden".
 */
export type NameIn = string | ((inside: Language) => string);

/**
 * What goes into the blank of one sentence. `said`: the sentence as it was handed out for the reader
 * (`words(language, area).entry`); `english`: the same entry of the English object (`sentenceLanguage`,
 * ./day-names.ts).
 */
export function nameIn(name: NameIn, said: string, english: string, language: Language): string {
  return typeof name === "string" ? name : name(sentenceLanguage(said, english, language));
}

/** "My notes with Sam": the heading her notes about a person have on every screen. */
export function notesWithSaid(words: Pick<PersonWords, "notesWith">, name: string, language: string): string {
  return say(words.notesWith, { name }, language);
}
