/**
 * What a host AGREES to and states when she applies, or answers the box at the top of her Hosting page (the area
 * "host-terms", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3c, rule 3): the one line above the
 * button that accepts the Host Agreement, with the link that opens it (on the website; no box is ticked there, the
 * founder, 26 December 2026, plans/181, part 2), the tick the phone apps still show, the question "business or
 * private" with its two answers, and the box that asks for them.
 *
 * An area of its own, so that a round of translating can leave it out until a lawyer has read it. What is written
 * down with her yes does not depend on these words: one line for each document she was shown, with its version and
 * the occasion (`agreementAcceptances`, src/legal/accept.ts), and her answer (`seller_kind` on her profile). The
 * documents themselves stay English.
 *
 * Sentences only. Only the server says them (the phone apps are sent them through their door).
 */
import { say } from "@/lib/home/say";
import { agreementSaid } from "@/lib/home/welcome-words";

export const HOST_TERMS = {
  /**
   * Right above the button that accepts, on the website: it names the button's own words. One sentence for each
   * number of documents; each document's name stands inside its own mark and is drawn as a link to exactly the
   * version shown. The Host Agreement alone, or with the Identity Check Notice for a host who passed the check
   * under an earlier notice.
   */
  pressOne: 'By pressing "{button}" you agree to the <first>{first}</first>.',
  pressTwo: 'By pressing "{button}" you agree to the <first>{first}</first> and the <second>{second}</second>.',
  /** Beside the tick, in the phone apps: for one document, and for two as the apps have always said it. */
  tickOne: "I have read and accept the <first>{first}</first>.",
  tickTwoApp: "I have read and accept the <first>{first}</first>, <second>{second}</second>.",
  /** In the phone apps, above the tick: opens the document on the website. */
  read: "Read the {document}",

  // "Business or private" (plans/46, decision 10). One short line with two choices, and no sentence under it (the
  // founder, 27 December 2026): her own answer is still asked, because the law has us pass on what she herself
  // said (docs/for-the-lawyer.md, point 131). The first choice says "(most common)": the founder asked for it a
  // third time on 28 December 2026, against the builder's advice (the same point, question 11).
  sellerQuestion: "How do you offer paid calls?",
  sellerPrivate: "As an individual (most common)",
  sellerBusiness: "As a business",
  /**
   * The small "i" beside the question (the founder, 27 December 2026): what a screen reader hears for it, and the
   * one line it opens. The line is the founder's of 28 December 2026: what a business owes a customer. The app
   * itself has no place for a host's name and address (docs/for-the-lawyer.md, point 132).
   */
  sellerAbout: "About this question",
  sellerAboutRule: "EU rules require a business to give customers its real name and a contact address.",

  /** The box at the top of the Hosting page, by what the host still owes. */
  box: {
    /** No sentence under this title (the founder, 27 December 2026): the question and the line by the button stand right under it. */
    both: {
      title: "Two things we need from you",
    },
    /** Both, and the Identity Check Notice in effect as well: the title counts all three. */
    three: {
      title: "Three things we need from you",
    },
    newVersion: {
      title: "The Host Agreement has a new version",
      text: "Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here.",
    },
    one: {
      title: "One thing we need from you",
      text: "Hosts on {app} accept the Host Agreement. Please read it and accept it below. Your answer about how you offer calls is kept; you can change it here.",
    },
    /** Only the Identity Check Notice is owed: she passed the identity check under an earlier one (plans/62-stand-in-hosts.md, decision 19). */
    notice: {
      title: "The Identity Check Notice has a new version",
      text: "It says that our team may look at your ID picture at Stripe when a customer reports that someone else took one of your calls. Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here.",
    },
    // (No sentence about the notice when it is owed beside something else, the founder, 28 December 2026: the line
    // by the button names both documents, each a link. What the notice changed is said in the notice itself, and in
    // the box of a host who owes the notice alone. docs/for-the-lawyer.md, point 140.)
  },
} as const;

export type HostTerms = typeof HOST_TERMS;

/**
 * The box at the top of the Hosting page, for a host who must still accept the Host Agreement or
 * say "business or private". The words follow what is missing: a host who has said business or
 * private is only asked for the agreement, as "a new version" if she accepted an earlier one, and
 * as the one thing missing if not.
 *
 * `notice`: she passed the identity check under an earlier Identity Check Notice, and accepts the one in effect
 * with the same button (plans/62-stand-in-hosts.md, decision 19). "only": nothing else is owed. "also": the title
 * counts the notice as one more thing, and no sentence is added for it. The text can be empty (the box that asks
 * for both): whoever draws the box then draws no line for it.
 */
export function hostBoxSaid(owed: { agreementOnly: boolean; acceptedBefore: boolean; notice?: "also" | "only" }, terms: HostTerms, app: string, language: string): { title: string; text: string } {
  const { box } = terms;
  if (owed.notice === "only") return box.notice;
  // The box that asks for both says nothing under its title; the other boxes have a text.
  const words = !owed.agreementOnly ? { title: box.both.title, text: "" } : owed.acceptedBefore ? box.newVersion : { title: box.one.title, text: say(box.one.text, { app }, language) };
  if (owed.notice !== "also") return words;
  // The notice as well: one more thing in a title that counts ("Two things" becomes "Three", "One thing" becomes "Two").
  return { title: !owed.agreementOnly ? box.three.title : owed.acceptedBefore ? words.title : box.both.title, text: words.text };
}

/**
 * The sentence beside the tick in the phone apps, said: each document's name put in, the marks around the names
 * left in for whoever draws it (`agreementPieces`, src/lib/home/welcome-words.ts). Null when no sentence names
 * that many documents: nothing may then be drawn in its place, never a sentence that leaves a document out.
 */
export function hostTickSaid(terms: HostTerms, titles: readonly string[], language: string): string | null {
  // (The sentence names no button: the tick itself is the yes.)
  return agreementSaid([terms.tickOne, terms.tickTwoApp], "", titles, language);
}

/**
 * The sentences of the line above the website's button, for one document and for two (`AgreementSentence`,
 * src/components/agreement-sentence.tsx, puts the button's words and the links in).
 */
export function hostPressSentences(terms: HostTerms): readonly string[] {
  return [terms.pressOne, terms.pressTwo];
}
