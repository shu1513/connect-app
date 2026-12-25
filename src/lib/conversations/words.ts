/**
 * Which sentence a conversation says, and its blanks filled (plans/49-messaging.md). One place, so the page and
 * the answer to a form that was sent a moment too late always say the same thing, and the phone app reads the same
 * through its door (plans/45-phone-apps/17b-messages-between-two-people.md).
 *
 * The sentences themselves stand in three areas since plans/171, part 4, piece 4e: "messages"
 * (src/lib/home/messages-words.ts), "messages-refusals" (./refusal-words.ts) and "messages-terms"
 * (./terms-words.ts). Each function here is handed an area's sentences in the reader's language
 * (`words(language, "messages-refusals")`), and that language for the numbers in them. Nothing here is about
 * anything but messages between two people and calls.
 */
import { APP_NAME } from "@/lib/home/app-name";
import type { Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { MESSAGE_REFUSALS, type MessageRefusals } from "./refusal-words";
import { CONVERSATION, type LimitProblem, type Refusal, shownRefusalFor } from "./rules";
import type { MessagesTerms } from "./terms-words";

/**
 * Why this person cannot write, in words for them. `name` is the other person as this person knows them. A host
 * whom the customer blocked and one he switched off read the same sentence (decision 15): the refusal itself never
 * names the reason.
 *
 * `first`: the same person as they are called at the start of a sentence, where that is another form: "This
 * customer" beside "this customer", for someone whose name may not be shown. One sentence begins with the name.
 *
 * A person without a name is handed in as a function (`NameIn`, src/lib/home/person-words.ts): the stand-in is
 * then said in the language of the sentence it goes into, English while that sentence still waits for its
 * translation.
 */
export function refusalWords(said: MessageRefusals, why: Refusal, name: NameIn, language: Language, first: NameIn = name): string {
  return say(said.why[why], { name: nameIn(why === "not_taking" ? first : name, said.why[why], MESSAGE_REFUSALS.why[why], language) }, language);
}

export function limitWords(said: MessageRefusals, problem: LimitProblem, name: NameIn, language: Language): string {
  return say(said.limit[problem], { n: CONVERSATION.inARow, name: nameIn(name, said.limit[problem], MESSAGE_REFUSALS.limit[problem], language) }, language);
}

/** "Please keep a message under 2000 characters." */
export function tooLongWords(said: MessageRefusals, language: string): string {
  return say(said.tooLong, { max: CONVERSATION.maxChars }, language);
}

/** The word filter found a word in the message (plans/60-message-word-filter.md): the one sentence of the area "messages-terms". */
export function notAllowedWords(terms: MessagesTerms, language: string): string {
  return say(terms.notAllowed, { app: APP_NAME }, language);
}

/**
 * Why this person cannot write, in the phone app's words. The website's sentence for every refusal
 * but one: a customer whose 7 days are over reads `writeAgain` here. `canBook`: whether the app has
 * a way for him to book her. Without one, that one refusal reads "This conversation is closed.",
 * by the website's own rule (`shownRefusalFor`). No other refusal is changed by a missing way to
 * book, and this is only ever asked after the writing rules have refused: someone who may still
 * write is never told that the conversation is closed.
 */
export function appRefusalWords(said: MessageRefusals, why: Refusal, name: NameIn, canBook: boolean, stopped: boolean, language: Language, first: NameIn = name): string {
  const shown = shownRefusalFor(why, canBook, stopped);
  return shown === "book_again" ? say(said.writeAgain, { name: nameIn(name, said.writeAgain, MESSAGE_REFUSALS.writeAgain, language) }, language) : refusalWords(said, shown, name, language, first);
}
