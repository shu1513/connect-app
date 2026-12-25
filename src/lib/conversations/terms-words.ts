/**
 * What a person is told when the word filter holds a message back (plans/60-message-word-filter.md), as an area:
 * "messages-terms" (plans/171-the-app-in-your-language/04-everything-else.md, piece 4e, and rule 3 of that plan).
 *
 * It tells a person that their own words were not passed on, and why. So it is **an area of its own, holding only
 * this**: a round of translating can leave it out until a lawyer has read it. Nothing is agreed to with it, no
 * version of it is recorded, and none is changed here. Only the server says it, to the website's box and through
 * the door to the phone apps.
 *
 * The filter itself (./filter.ts) knows English words only. That is a rule, not wording, and is unchanged.
 *
 * Sentences only. `{app}`: the app's name. Imports nothing.
 */
export const MESSAGES_TERMS = {
  /** The word filter found a word in the message. What was typed stays in the box. */
  notAllowed: "Your message was not sent. It has words that {app} does not allow. Please take them out and send it again.",
} as const;
export type MessagesTerms = typeof MESSAGES_TERMS;
