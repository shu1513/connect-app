import { blockAction } from "@/app/report/actions";
import { END_WORDS } from "@/lib/call-page/end-words";
import { BLOCK_WORDS } from "@/lib/safety/block-words";
import { BlockSure } from "./block-sure";

/**
 * A small "Block" link for a host's page, a conversation and a call's page. It blocks nobody by itself: a box asks
 * first, and says what the block ends (plans/143-a-block-follows-the-cancelling-rule.md).
 *
 * `other`: who would be blocked, a host or a customer of the person who reads this. The sentence differs: a customer
 * who blocks a host is told that his calls with her are cancelled as his own cancellations.
 *
 * `label`: the link's own words in the reader's language, from a page that has moved them (a host's page: plans/171,
 * piece 2e). The box that asks first is part 4 of that plan, and English until then.
 */
export function BlockButton({ userId, name, back, other, label }: { userId: string; name: string; back: string; other: "host" | "customer"; label?: string }) {
  return (
    <form action={blockAction} className="inline">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="back" value={back} />
      <BlockSure
        label={label ?? BLOCK_WORDS.label(name)}
        className="underline underline-offset-2"
        sure={{ title: BLOCK_WORDS.title(name), words: END_WORDS.blockWhat(name, undefined, other), yes: BLOCK_WORDS.yes, no: BLOCK_WORDS.no }}
      />
    </form>
  );
}
