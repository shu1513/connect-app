/**
 * What the server refuses with when someone saves hours for "Notify me when a time opens"
 * (plans/149-tell-me-when-a-time-opens.md; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2f,
 * rule 3). Each is thrown as a `WaitError` that knows its sentence (./waits.ts), or said by the step that read what
 * was sent; the page or the phone apps' door that catches it says it in the reader's language (`refusalSaid`,
 * src/words/said.ts).
 *
 * An area of its own, "notify-refusals": only areas so named are looked in for a refusal's sentence, and the phone
 * apps do not carry them (the server says them).
 *
 * Sentences only (the founder's rule: no sentence that explains a rule).
 */
export const WAIT_REFUSALS = {
  noMarks: "Mark at least one hour.",
  tooMany: "You are waiting for {limit, plural, one {# host} other {# hosts}} already. Stop one first.",
  /** One answer for everything else, so that nothing is said about a host, a page or a block. */
  notNow: "That cannot be saved right now.",
} as const;
