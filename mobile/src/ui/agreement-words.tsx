/**
 * The sentence beside the button that accepts documents ("By pressing … you agree to the Terms of Service and
 * the Payment Terms."), on the sign-up form and on the "18 and terms" step: one sentence, as the website says
 * it, with each document's name a link to its exact version (plans/171, piece 1c). That is what makes pressing
 * the button an acceptance.
 *
 * The server sends the sentence whole, with each document's place marked. A marked place is drawn as THAT
 * place's document, name and link together, whatever stands inside the mark. A sentence that does not mark
 * every document exactly once is not drawn: the app then shows what it showed before the plan, the sentence's
 * beginning and the documents as a list under it, which a server from before the plan sends alone.
 *
 * `privacy`, "See our Privacy Policy.", ends the same paragraph as a sentence of its own: that policy is shown
 * and never agreed to (docs/legal/README.md, section 1).
 */
import { agreementPieces } from "../../../src/lib/home/welcome-words";
import { openWebsite } from "@/lib/website";
import { LinkedWords, linkedParts, MarkedWords, TextLink, Words } from "./pieces";

export function AgreementWords({ step, privacy }: { privacy: string; step: { sentence: string; whole?: string | null; agreements: readonly { name: string; title: string; href: string }[] } }) {
  const toPrivacy = { privacy: () => void openWebsite("/privacy") };
  const pieces = typeof step.whole === "string" ? agreementPieces(step.whole, step.agreements.length) : null;
  if (pieces) {
    const agreed = pieces.map((piece) => (typeof piece === "string" ? piece : { label: step.agreements[piece.document].title, onPress: () => void openWebsite(step.agreements[piece.document].href) }));
    return <LinkedWords parts={[...agreed, " ", ...linkedParts(privacy, toPrivacy)]} />;
  }
  return (
    <>
      <Words>{step.sentence}:</Words>
      {step.agreements.map((agreement) => (
        <TextLink key={agreement.name} label={agreement.title} onPress={() => void openWebsite(agreement.href)} />
      ))}
      <MarkedWords sentence={privacy} links={toPrivacy} />
    </>
  );
}
