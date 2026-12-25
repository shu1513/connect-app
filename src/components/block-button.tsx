import { blockAction } from "@/app/report/actions";
import type { NameIn } from "@/lib/home/person-words";
import { viewerLanguage } from "@/lib/language";
import { blockWhatWebSaid } from "@/lib/safety/block-web";
import { blockLabelSaid, blockTitleSaid, byName } from "@/lib/safety/block-words";
import { blockSaidIn, blockWebSaidIn } from "@/lib/safety/said";
import { BlockSure } from "./block-sure";

/**
 * A small "Block" link for a host's page, a conversation and a call's page. It blocks nobody by itself: a box asks
 * first, and says what the block ends (plans/143-a-block-follows-the-cancelling-rule.md).
 *
 * `other`: who would be blocked, a host or a customer of the person who reads this. The sentence differs: a customer
 * who blocks a host is told that his calls with her are cancelled as his own cancellations.
 *
 * `name`: a name, or a stand-in for someone whose name cannot be read ("this person"), which is said in the language of
 * each sentence it goes into (`NameIn`): English while that sentence still waits for its translation.
 *
 * `label`: the link's own words, from a page that has made them already (a host's page: plans/171, piece 2e).
 *
 * The link and the box that asks first are said in the reader's language (plans/171, part 4, piece 4g: the areas
 * "block" and, for what the block ends, "block-web-terms", which is the website's alone because it names the
 * monthly contribution of a project).
 */
export async function BlockButton({ userId, name, back, other, label }: { userId: string; name: NameIn; back: string; other: "host" | "customer"; label?: string }) {
  const language = await viewerLanguage();
  const said = blockSaidIn(language);
  return (
    <form action={blockAction} className="inline">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="back" value={back} />
      <BlockSure
        label={label ?? blockLabelSaid(said, name)}
        className="underline underline-offset-2"
        sure={{ title: blockTitleSaid(said, name), words: blockWhatWebSaid(blockWebSaidIn(language), byName(name), other), yes: said.own.yes, no: said.shared.notNow }}
      />
    </form>
  );
}
