import Link from "next/link";
import { AGREEMENT_PLACES, agreementSaid } from "@/lib/home/welcome-words";
import { Marked } from "./marked";

/** A document the sign-up button accepts, with the address of exactly the version in effect. */
export type AgreementShown = { name: string; title: string; version: string; href: string };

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
  const said = agreementSaid(sentences, button, agreements.map((agreement) => agreement.title), language);
  if (said === null) throw new Error(`No sentence names ${agreements.length} documents.`);
  const marks = Object.fromEntries(
    agreements.map((agreement, at) => [
      AGREEMENT_PLACES[at],
      () => (
        <Link href={agreement.href} target="_blank" className="font-medium text-blue-700 underline underline-offset-2" data-agreement={`${agreement.name}@${agreement.version}`}>
          {agreement.title}
        </Link>
      ),
    ]),
  );
  return <Marked sentence={said} marks={marks} />;
}

/**
 * "See our Privacy Policy.", at the end of the same paragraph (`privacy`, src/lib/home/sign-in-words.ts). It is a
 * sentence of its own on purpose: that policy is shown and never agreed to (docs/legal/README.md, section 1).
 */
export function SeePrivacy({ sentence }: { sentence: string }) {
  return (
    <Marked
      sentence={sentence}
      marks={{
        privacy: (name) => (
          <Link href="/privacy" target="_blank" className="font-medium text-blue-700 underline underline-offset-2">
            {name}
          </Link>
        ),
      }}
    />
  );
}
