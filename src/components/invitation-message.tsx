/**
 * The few words a host sent with an invitation to her membership, as the invited person reads them: in quotation
 * marks, signed with her name (plans/195-invite-with-a-message.md; the founder, 30 December 2026: "'Sam, I loved our
 * talk today. ...' - Maya"). It stands over the invitation's description, and is left out when she wrote nothing.
 * Her name follows on the same line, in the same weight (the founder, the same day: it "doesn't have to take up
 * another line if it doesn't need to", nor be bold); it goes to the next line whole when the line is full.
 *
 * What she wrote is drawn as plain text, whichever way its script runs.
 */
export function InvitationMessage({ message, from }: { message: string; from: string }) {
  return (
    <figure className="mt-3 rounded-2xl bg-stone-100 px-4 py-3 text-sm text-stone-900" data-invitation-message>
      <blockquote dir="auto" className="inline whitespace-pre-line">
        “{message}”
      </blockquote>{" "}
      <figcaption className="inline whitespace-nowrap">– {from}</figcaption>
    </figure>
  );
}
