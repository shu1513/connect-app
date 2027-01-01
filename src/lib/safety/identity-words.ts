/**
 * The identity check's sentences that only the server says, and the functions that pick and fill a sentence of
 * the check (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3g). The sentences of the page itself are
 * the area "id-check" (src/lib/home/id-check-words.ts), which the phone apps carry too. Here:
 *
 *  - `ID_CHECK_TERMS` (the area "id-check-terms"): what a person agrees to before a check is started.
 *  - `ID_CHECK_REFUSALS` (the area "id-check-refusals"): what the server refuses with.
 *  - `ID_CHECK_EMAILS`: the emails in English, under the names they had. The email to the account that already
 *    has an ID is written in ITS language (`idHolderEmail`; the area "safety-email-terms", ./email-words.ts;
 *    plans/171, part 5, piece 5j). The three lines of the email about a new request stand here, as they were.
 *
 * Each function is handed the sentences in the reader's language (`words(language, "id-check")`), so the website's
 * page and the phone apps' door say the same in every language. No database and no network.
 */
import { IDENTITY_TRIES, type HostIdStand } from "./identity-rules";
import { APP_NAME } from "@/lib/home/app-name";
import { BOOKING_WORDS } from "@/lib/home/booking-words";
import { ID_CHECK_WORDS, type IdCheckWords } from "@/lib/home/id-check-words";
import { ENGLISH } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { ENGLISH_SAFETY_EMAIL, type SafetyEmailWords } from "./email-words";

/**
 * What a person AGREES to before a check is started, on the website and in the phone apps: the small line under
 * every button that starts a check, and the button itself, whose press is the agreement (plans/46-agreements-live.md,
 * decision 9; plans/176-two-steps-to-start.md, part 4: the notice is a link, no longer shown in full, and nothing
 * is ticked).
 *
 * **An area of its own, holding only such sentences**, so that a round of translating can leave it out until a
 * lawyer has read it. What is written down when a person agrees is the VERSION of the Identity Check Notice that
 * was shown (src/legal/accept.ts, `acceptIdentityNotice`; and on the check's own line, src/lib/safety/identity.ts,
 * `startIdentityCheck`). Nothing is written down about these sentences or about the language they were read in:
 * the notice itself is English, and `own` stands in it word for word (a test keeps watch, src/legal/registry.test.ts).
 * What an agreement shown in another language means is a question for the lawyer (docs/for-the-lawyer.md, section 116).
 *
 * `{app}`: the app's name. Only the server says this area: the phone apps are sent its sentences.
 *
 * Sentences only.
 */
export const ID_CHECK_TERMS = {
  /**
   * The one small line under every button that starts a check (plans/176, part 4; the founder, 25 December 2026:
   * the notice box and the tick "can go"). Pressing the button is the agreement to the notice, in the version in
   * effect, written down before Stripe is asked for anything. The marked words are the link to the notice, whose
   * name is a legal document's and stays English.
   */
  agree: "By continuing you agree to the <notice>Identity Check Notice</notice>.",
  /**
   * The promise that the check is the person's own (plans/62-stand-in-hosts.md, part 2, decision 23). It was a box
   * to tick until plans/176, part 4; now it is agreed to with the notice, in which it stands word for word (a test
   * keeps watch). Still sent to copies of the phone app from before then, which show their button only with it.
   */
  own: "I am doing this check myself, with my own ID. If I host calls, I am the person customers will see on them. If someone else manages my page, they must hand this step to me.",
  // (The button that starts a check has no words of its own: it reads as the page is named, "Verify who I am", the
  // area "booking" (the founder, 25 and 26 December 2026), and a sentence stands once. Until
  // plans/200-confirm-id-where-you-book.md it read "Start a new check" while an earlier check was open; now a check
  // that is running has no button beside it, and one that was not sent in is said nowhere.)
} as const;

export type IdCheckTerms = typeof ID_CHECK_TERMS;

/**
 * What the server refuses with: a check that cannot be started, and a host's step that needs a passed check
 * (plans/82-id-check-before-the-first-call.md). Each is thrown as a refusal that knows its sentence
 * (`new IdentityError(ID_CHECK_REFUSALS.passedAlready)`); the page or the phone apps' door that catches it says it in
 * the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "id-check-refusals": only areas so named are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * Sentences only.
 */
export const ID_CHECK_REFUSALS = {
  passedAlready: "You have already passed the identity check.",
  noTriesLeft: "You have used all your tries. Please write to us.",
  noStripePage: "Stripe did not return a page to go to. Please try again.",
  // What the server answers a host's press with until she has passed.
  beforeAccept: "Confirm who you are before you accept a request.",
  beforeNow: "Confirm who you are before you switch on Available now.",
  beforeMembership: "Confirm who you are before you offer a membership.",
  beforeKeep: "Confirm who you are before you keep or propose a time for someone.",
} as const;

/**
 * One ID, one account (plans/86-one-id-one-account.md): the email to the account that already has the ID
 * (decision 7), in the language of that account's holder. It names nobody but the holder. `said`: the area
 * "safety-email-terms" and the frame as they read them (`safetyEmailSaid`, ./email-said.ts).
 */
const holderLines = ({ terms, language }: Pick<SafetyEmailWords, "terms" | "language">): string =>
  [say(terms.idRefused, { app: APP_NAME }, language), terms.idYours, terms.idNotYou].join("\n\n");
export function idHolderEmail(said: Pick<SafetyEmailWords, "terms" | "frame" | "language">, input: { name: string; supportEmail: string }): { subject: string; text: string } {
  return {
    subject: say(said.terms.idSubject, { app: APP_NAME }, said.language),
    text: [said.frame.hi(input.name), "", holderLines(said), "", said.frame.footer(input.supportEmail)].join("\n"),
  };
}

/** The emails about the check, in English. */
export const ID_CHECK_EMAILS = {
  // The email to the account that already has the ID, in English (`idHolderEmail` writes it for its receiver).
  holderSubject: say(ENGLISH_SAFETY_EMAIL.terms.idSubject, { app: APP_NAME }, ENGLISH),
  holderEmail: holderLines(ENGLISH_SAFETY_EMAIL),
  // The three below in English, for the check script that looks for them. The email itself reads them in the host's
  // language from the area "booking-email-terms" (src/lib/booking/email-words.ts; a test there holds the two equal).
  /** In the email about a new request, for a host who has not passed. (The address of the check follows `inEmailPending` only.) */
  inEmail: "Before you can accept it, confirm your ID. The button is on that page.",
  inEmailPending: "Before you can accept it, your ID check has to be finished. See where it stands:",
  inEmailNoTries: `Before you can accept it, you need to confirm who you are, and you have used all ${IDENTITY_TRIES} tries of the ID check. Please write to us.`,
  /** In the place of `inEmailNoTries` for a host Stripe will not check because of her age (plans/200, rule 4). */
  inEmailAgeRefused: "Before you can accept it, you need to confirm who you are. Stripe cannot check your ID. Please write to us.",
} as const;

/** What the ID page says about a check that was refused under plans/86, or nothing. */
export type IdRefusal = "same_id" | "same_id_gone" | "unreadable";
export function refusalWords(said: IdCheckWords, refused: IdRefusal | null, language: string): string | null {
  if (refused === "same_id") return say(said.sameId, { app: APP_NAME }, language);
  if (refused === "same_id_gone") return say(said.sameIdGone, { app: APP_NAME }, language);
  return refused === "unreadable" ? said.unreadable : null;
}

/**
 * "You have used all 3 tries. Please write to us." For someone Stripe will not check because of their age
 * (plans/200, rule 4), who has used none: "Stripe cannot check your ID. Please write to us."
 */
export const noTriesSaid = (said: IdCheckWords, language: string, ageRefused = false): string => (ageRefused ? said.ageRefused : say(said.noTries, { tries: IDENTITY_TRIES }, language));

/** Beside the button: "2 of 3 tries left". */
export const triesSaid = (said: IdCheckWords, left: number, language: string): string => say(said.tries, { left, tries: IDENTITY_TRIES }, language);

/**
 * What stands over the notice: its own name, and while it is a draft, that it is one. `title`: the notice's name,
 * which is a legal document's and stays English.
 */
export const noticeTitleSaid = (said: IdCheckWords, title: string, draft: boolean, language: string): string => (draft ? say(said.noticeDraft, { notice: title }, language) : title);

/** The page's sentence as plain words, for whoever cannot draw a link inside a sentence (an installed older copy of the phone app). */
export const whatPlain = (said: IdCheckWords): string => said.what.replace(/<\/?stripe>/g, "");

/** The small line under the button, with the marks around the notice's name left in for whoever draws the link. */
export const agreeSaid = (terms: IdCheckTerms, language: string): string => say(terms.agree, {}, language);
/** The same as plain words, for whoever cannot draw a link inside a sentence (a copy of the phone app from before plans/176). */
export const agreePlain = (terms: IdCheckTerms, language: string): string => agreeSaid(terms, language).replace(/<\/?notice>/g, "");


/**
 * For a host who has not passed the check yet (plans/82-id-check-before-the-first-call.md). Her page may be live
 * and people may ask her, but she cannot accept a request, switch on "available now", offer a membership, or keep
 * or propose a time for someone until she has passed. The website and the phone app say the same.
 *
 * What she is shown where a button would be, or beside something greyed out: the line, and the words of the way to
 * the check (none once she has used every try). `line`: which sentence stands there for a check not started yet.
 * Null for a host who has passed. One rule for the website and the phone apps.
 *
 * `said.button`: "Verify who I am", which the request box already says (the area "booking").
 */
export type IdNeededLine = "toAccept" | "toUse";
export type IdNeeded = { line: string; button: string | null };
export function idNeededWith(said: { needed: IdCheckWords["needed"]; ageRefused: string; button: string }, stand: HostIdStand, line: IdNeededLine, language: string): IdNeeded | null {
  if (stand === "passed") return null;
  if (stand === "age_refused") return { line: said.ageRefused, button: null };
  if (stand === "no_tries") return { line: say(said.needed.noTries, { tries: IDENTITY_TRIES }, language), button: null };
  return stand === "pending" ? { line: said.needed.pending, button: said.needed.buttonPending } : { line: said.needed[line], button: said.button };
}

/** One of the two lines, as a caller from before piece 3g names it: by its English sentence. */
export type IdNeededEnglish = IdCheckWords["needed"]["toAccept" | "toUse"];
export const idNeededLineOf = (line: IdNeededLine | IdNeededEnglish): IdNeededLine => (line === "toAccept" || line === ID_CHECK_WORDS.needed.toAccept ? "toAccept" : "toUse");

/**
 * The host's line, the way to the check and the four refusals in English, under the names the code had before
 * piece 3g. Each entry IS its area's entry (the same text, not a copy): a refusal thrown with one knows its
 * sentence, and is said in the reader's language by whoever catches it with `refusalSaid`.
 */
// Her requests, "Available now", her posts and a kept or proposed time ask `idNeededSaid` (./identity-said.ts) with
// their reader's language. Still read under these names: by the steps that throw one of the four refusals, by her
// list of requests to name the line it wants.
export const HOST_ID_WORDS = {
  toAccept: ID_CHECK_WORDS.needed.toAccept,
  toUse: ID_CHECK_WORDS.needed.toUse,
  button: BOOKING_WORDS.confirmId.button,
  refusedAccept: ID_CHECK_REFUSALS.beforeAccept,
  refusedNow: ID_CHECK_REFUSALS.beforeNow,
  refusedMembership: ID_CHECK_REFUSALS.beforeMembership,
  refusedKeep: ID_CHECK_REFUSALS.beforeKeep,
  // In English, for the check script (see ID_CHECK_EMAILS).
  inEmail: ID_CHECK_EMAILS.inEmail,
  inEmailPending: ID_CHECK_EMAILS.inEmailPending,
  inEmailNoTries: ID_CHECK_EMAILS.inEmailNoTries,
  inEmailAgeRefused: ID_CHECK_EMAILS.inEmailAgeRefused,
} as const;

// The same in English under its old name, for whoever still reads it: every page and door file asks `idNeededSaid`
// with its reader's language (her membership's screen too, since plans/171, part 4, piece 4d).
export function hostIdNeededWords(stand: HostIdStand, line: IdNeededEnglish): IdNeeded | null {
  return idNeededWith({ needed: ID_CHECK_WORDS.needed, ageRefused: ID_CHECK_WORDS.ageRefused, button: HOST_ID_WORDS.button }, stand, idNeededLineOf(line), ENGLISH);
}
