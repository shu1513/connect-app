/**
 * The words of a call's entry in a person's own calendar: its title and its one sentence, in the language of the
 * person whose calendar it is (the area "calendar-entry"; plans/171-the-app-in-your-language/05-emails-and-notices.md,
 * piece 5n).
 *
 * Every way a call reaches a calendar says these words and no others (plans/145-calls-in-your-own-calendar, rule 6
 * of the overview): the file in an email, the "Add to calendar" button with its two links and its file, a connected
 * Google or Outlook calendar, and the list Apple's Calendar subscribes to.
 *
 * WRITTEN ONCE, KEPT AS WRITTEN. An entry is written in the person's language of that moment, and nothing rewrites
 * it when they choose another language afterwards. Nothing ever finds an entry by its words: a file is known by its
 * number (`calendarUid`, ./ics.ts), an entry at Google or Microsoft by the number kept beside it. So a cancellation
 * written in another language than its invitation still takes that invitation's entry out.
 *
 * A plain file: it is handed the sentences and gives back text. Which sentences a person gets is asked where the
 * entry is made (`entryWordsIn`, ./way.ts).
 */
import { APP_NAME } from "@/lib/home/app-name";
import { sentenceLanguage } from "@/lib/home/day-names";
import type { Language } from "@/lib/home/languages";
import type { NameIn } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { MEMBERSHIP_WORDS } from "@/lib/membership/member-sentences";
import { shownName } from "@/lib/people/people-words";
import { DELETE_ACCOUNT_WORDS } from "@/lib/profiles/delete-words";

export const CALENDAR_ENTRY_WORDS = {
  /** The title of a person's entry. `{name}`: the other person of the call; `{app}`: the app's name. */
  title: "Call with {name} ({app})",
  /** The one sentence of an entry; the web address of the call's page stands under it. `{app}`: the app's name. */
  sentence: "To move or cancel this call, open it on {app}.",
} as const;
export type CalendarEntryWords = typeof CALENDAR_ENTRY_WORDS;

/**
 * Everything an entry is written with, for one person: the area's two sentences, and the two stand-ins for the other
 * person's name, which are sentences of other areas (a sentence stands once).
 */
export type EntrySet = {
  words: CalendarEntryWords;
  /** "your host" (the area "membership"). */
  yourHost: string;
  /** "your customer" (the area "delete-account"). */
  yourCustomer: string;
};

/** The same in English, as it is written in the code. */
export const ENGLISH_ENTRY: EntrySet = { words: CALENDAR_ENTRY_WORDS, yourHost: MEMBERSHIP_WORDS.yourHost, yourCustomer: DELETE_ACCOUNT_WORDS.yourCustomer };

/** What an entry says in words, as it was written for one person. */
export type EntryWritten = { title: string; sentence: string };

/**
 * An entry's title and its sentence for one person. `set`: the sentences in that person's language; `language`:
 * that language.
 *
 * `other`: the other person of the call, whom the title names. `name`: their name as this person knows them (or a
 * function that gives it in the language it is asked for); `is`: which of the two they are. A name that holds an
 * email address is never written into a title: a person can save their address as their name, and nobody is handed
 * another person's address that way (`shownName`). The title then says "your host" or "your customer", in the
 * language of the title itself: English while the title still waits for its translation, so that nobody reads half
 * of each. (The twin of `otherPersonNamed`, ./ics.ts, which says the same in English only.)
 */
export function entryWritten(set: EntrySet, language: Language, other: { name: NameIn | null; is: "host" | "customer" }): EntryWritten {
  const W = set.words;
  const inside = sentenceLanguage(W.title, CALENDAR_ENTRY_WORDS.title, language);
  const theirs = inside === language ? set : ENGLISH_ENTRY;
  const name = typeof other.name === "function" ? other.name(inside) : other.name;
  return {
    title: say(W.title, { name: shownName(name) ?? (other.is === "host" ? theirs.yourHost : theirs.yourCustomer), app: APP_NAME }, language),
    sentence: say(W.sentence, { app: APP_NAME }, language),
  };
}
