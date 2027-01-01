import { blockAction } from "@/app/report/actions";
import type { NameIn } from "@/lib/home/person-words";
import { viewerLanguage } from "@/lib/language";
import { blockWebFactsBetween } from "@/lib/safety/block-facts";
import { blockWhatWebSaid } from "@/lib/safety/block-web";
import { blockLabelSaid, blockTitleSaid, byName, NOTHING_BETWEEN } from "@/lib/safety/block-words";
import { blockSaidIn, blockWebSaidIn } from "@/lib/safety/said";
import { getUser } from "@/lib/session";
import { BlockSure } from "./block-sure";

/**
 * A small "Block" link for a host's page, a conversation and a call's page. It blocks nobody by itself: a box asks
 * first, and says what the block ends between these two, and only that (plans/143-a-block-follows-the-cancelling-rule.md;
 * plans/203-after-a-bad-call.md, part D).
 *
 * `other`: who would be blocked, a host or a customer of the person who reads this. The first sentence differs.
 *
 * `name`: a name, or a stand-in for someone whose name cannot be read ("this person"), which is said in the language of
 * each sentence it goes into (`NameIn`): English while that sentence still waits for its translation.
 *
 * `label`: the link's own words, from a page that has made them already (a host's page: plans/171, piece 2e).
 *
 * The link and the box that asks first are said in the reader's language (plans/171, part 4, piece 4g: the areas
 * "block", "block-terms" and, for the monthly contribution of a project, "block-web-terms", which is the website's
 * alone).
 */
export async function BlockButton({ userId, name, back, other, label }: { userId: string; name: NameIn; back: string; other: "host" | "customer"; label?: string }) {
  const language = await viewerLanguage();
  const said = blockSaidIn(language);
  // What stands between the two right now: the box says only that (plans/203-after-a-bad-call.md, part D).
  const reader = await getUser();
  const facts = reader ? await blockWebFactsBetween(reader.id, userId, new Date(), other) : { ...NOTHING_BETWEEN, theirContribution: false, myContribution: false };
  return (
    <form action={blockAction} className="inline">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="back" value={back} />
      <BlockSure
        label={label ?? blockLabelSaid(said, name)}
        className="underline underline-offset-2"
        sure={{ title: blockTitleSaid(said, name), words: blockWhatWebSaid(blockWebSaidIn(language), said, byName(name), other, facts), yes: said.own.yes, no: said.shared.notNow }}
      />
    </form>
  );
}
