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
 */
import { agreementPieces } from "../../../src/lib/home/welcome-words";
import { openWebsite } from "@/lib/website";
import { LinkedWords, TextLink, Words } from "./pieces";

export function AgreementWords({ step }: { step: { sentence: string; whole?: string | null; agreements: ReadonlyArray<{ name: string; title: string; href: string }> } }) {
  const pieces = typeof step.whole === "string" ? agreementPieces(step.whole, step.agreements.length) : null;
  if (pieces) {
    return <LinkedWords parts={pieces.map((piece) => (typeof piece === "string" ? piece : { label: step.agreements[piece.document].title, onPress: () => void openWebsite(step.agreements[piece.document].href) }))} />;
  }
  return (
    <>
      <Words>{step.sentence}:</Words>
      {step.agreements.map((agreement) => (
        <TextLink key={agreement.name} label={agreement.title} onPress={() => void openWebsite(agreement.href)} />
      ))}
    </>
  );
}
