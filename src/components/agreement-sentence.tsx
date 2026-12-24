import Link from "next/link";
import { blanksOf, say } from "@/lib/home/say";
import { Marked } from "./marked";

/** A document the sign-up button accepts, with the address of exactly the version in effect. */
export type AgreementShown = { name: string; title: string; version: string; href: string };

/** The places of the documents in a sentence: `<first>…</first>`, `{first}`, and so on. */
const PLACES = ["first", "second", "third", "fourth"] as const;

/**
 * The sentence right above a button that accepts documents (plans/112-sign-up-on-one-page.md; the welcome
 * step): it names the button's own words, in the same language as the button, and each document's name is a
 * link to the exact version, by its place in the sentence. The names and the links look like links
 * (docs/legal/lawyer-review-2026-12-03.md, point 1).
 *
 * `sentences`: the sentence for one document, for two, and so on (src/lib/home/sign-in-words.ts,
 * src/lib/home/welcome-words.ts).
 *
 * Two things a translation cannot get wrong here. A marked place is drawn as that place's own document, its
 * name and its link together, whatever stands inside the mark: no name can lead to another document's
 * version. And with no sentence for the number of documents there are, nothing is drawn and the page fails:
 * never a sentence that leaves a document out. (That every translation marks each place once, with its own
 * blank in it, is tried over the translation files: agreement-sentence.test.ts.)
 */
export function AgreementSentence({ sentences, button, agreements, language }: { sentences: readonly string[]; button: string; agreements: AgreementShown[]; language: string }) {
  if (agreements.length === 0) return null;
  const sentence = sentences[agreements.length - 1];
  if (!sentence || agreements.length > PLACES.length) throw new Error(`No sentence names ${agreements.length} documents.`);
  const titles: Record<string, string> = Object.fromEntries(agreements.map((agreement, at) => [PLACES[at], agreement.title]));
  const marks = Object.fromEntries(
    agreements.map((agreement, at) => [
      PLACES[at],
      () => (
        <Link href={agreement.href} target="_blank" className="font-medium text-blue-700 underline underline-offset-2" data-agreement={`${agreement.name}@${agreement.version}`}>
          {agreement.title}
        </Link>
      ),
    ]),
  );
  // (A sentence for fewer documents has fewer blanks; the values it does not name are not handed to it.)
  const values = { button, ...Object.fromEntries(blanksOf(sentence).filter((blank) => Object.hasOwn(titles, blank)).map((blank) => [blank, titles[blank]])) };
  return <Marked sentence={say(sentence as string, values, language)} marks={marks} />;
}
