/**
 * The WEBSITE's question before a block: what blocking ends between the two, with the monthly contribution a
 * project can have (plans/171-the-app-in-your-language/04-everything-else.md, piece 4g; part 4, rule 5).
 *
 * A file of its own, beside ./block-words.ts: the phone apps never name a contribution, so no file of their door
 * reads this one. The apps' question is `blockWhatSaid`, which names at most a membership.
 */
import { BLOCK_WEB_TERMS, type BlockWebTerms } from "./block-web-terms";
import { withName, type Named } from "./block-words";

/** The website's two questions in one reader's language (the area "block-web-terms"). */
export type BlockWebSaid = { web: BlockWebTerms; language: string };

/** The same in English. */
export const ENGLISH_BLOCK_WEB: BlockWebSaid = { web: BLOCK_WEB_TERMS, language: "en" };

/** What blocking ends between the two, said on the website before it is done. `other`: who is being blocked. */
export function blockWhatWebSaid(said: BlockWebSaid, who: Named, other: "host" | "customer"): string {
  const entry = other === "host" ? "host" : "customer";
  return withName(said, said.web[entry], BLOCK_WEB_TERMS[entry], who);
}
