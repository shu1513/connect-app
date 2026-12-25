/**
 * What only the WEBSITE says before a block: the question that names a monthly contribution (the area
 * "block-web-terms", plans/171-the-app-in-your-language/04-everything-else.md, piece 4g; part 4, rule 5).
 *
 * The phone apps never name a contribution (projects are not in them: the stores' rules). So these two
 * questions are an area of their own, which the apps do not carry and no file of the apps' door reads; the apps'
 * questions are the area "block-terms" (./block-sentences.ts). A test holds both (./block-words.test.ts).
 *
 * Agreed wording, like "block-terms": a block costs what cancelling costs (plans/143).
 *
 * Sentences only, and no imports. `{name}`: the other person inside a sentence. `{first}`: the same person where
 * the name begins a sentence.
 */
export const BLOCK_WEB_TERMS = {
  /** A host blocks a customer. */
  customer:
    "{first} can no longer ask you for calls or write to you. Your other calls with {name} that are still to come are cancelled at no charge, and any membership or monthly contribution between you ends. {first} is told that those have ended, never that you blocked them.",
  /** A customer blocks a host. */
  host: "You will have no more calls with {name}, and {name} can no longer write to you. Your calls with {name} that are still to come are cancelled as if you had cancelled them yourself: one you can no longer cancel for free is charged in full. Any membership or monthly contribution between you ends. {first} is told that those have ended, never that you blocked them.",
} as const;
export type BlockWebTerms = typeof BLOCK_WEB_TERMS;
