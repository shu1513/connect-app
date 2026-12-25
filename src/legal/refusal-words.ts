/**
 * What the server refuses with when a person accepts legal documents (src/legal/accept.ts), as a refusal that
 * knows its sentence (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3g): the page or the phone
 * apps' door that catches it says it in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * An area of its own, "agreement-refusals": only areas so named are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them).
 *
 * The documents themselves stay English.
 *
 * Sentences only.
 */
export const AGREEMENT_REFUSALS = {
  /** The page showed a version that is no longer the one due: nothing was written, and the person reads the new one. */
  changed: "These documents have changed since this page was opened. Please read them again.",
} as const;
