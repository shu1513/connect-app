/**
 * What only the WEBSITE says about a bank dispute and about money owed back (the area "dispute-web",
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4h; part 4, rule 5): what a payment is called
 * when it was a tip or a contribution to her project.
 *
 * The phone apps never name such money: a dispute or a take-back about it is not shown in them at all
 * (src/lib/app-door/disputes-shown.ts, `debtMayReachApps`). So these sentences are an area of their own, which
 * the apps do not carry and no file of the apps' door reads. A test holds both (./page-words.test.ts).
 *
 * Each stands in the place of "<what></what>" in the opening sentence of a dispute's page and in the sentences
 * about a take-back, like the names in the area "dispute". `{customer}`: who gave it, or "the customer".
 * "<when></when>": when the call began. `{project}`: her project's name, as she typed it.
 *
 * Sentences only, and no imports.
 */
export const DISPUTE_WEB_WORDS = {
  what: {
    tip: "a tip from {customer}",
    tipOn: "a tip for the call on <when></when> from {customer}",
    contribution: "a contribution from {customer}",
    contributionTo: 'a contribution to "{project}" from {customer}',
  },
} as const;
export type DisputeWebWords = typeof DISPUTE_WEB_WORDS;
