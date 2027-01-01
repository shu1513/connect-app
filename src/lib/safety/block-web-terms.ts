/**
 * What only the WEBSITE says before a block: the two sentences that name a monthly contribution (the area
 * "block-web-terms", plans/171-the-app-in-your-language/04-everything-else.md, piece 4g; part 4, rule 5).
 *
 * The phone apps never name a contribution (projects are not in them: the stores' rules). So these sentences are
 * an area of their own, which the apps do not carry and no file of the apps' door reads; everything else the box
 * before a block says is the area "block-terms" (./block-sentences.ts). A test holds both (./safety-words.test.ts).
 *
 * Each is said only when there is such a contribution (plans/203-after-a-bad-call.md, part D).
 *
 * Sentences only, and no imports. `{name}`: the other person inside a sentence. `{first}`: the same person where
 * the name begins a sentence.
 */
export const BLOCK_WEB_TERMS = {
  /** The other person contributes monthly to the reader. */
  theirContribution: "{first}'s monthly contribution to you ends.",
  /** The reader contributes monthly to the other person. */
  myContribution: "Your monthly contribution to {name} ends.",
} as const;
export type BlockWebTerms = typeof BLOCK_WEB_TERMS;
