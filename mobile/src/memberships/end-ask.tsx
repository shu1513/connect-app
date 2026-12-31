import { useState } from "react";
import type { AppSure } from "../../../src/lib/app-door/types";
import { endPressCounts } from "@/lib/end-ask-rules";
import { Button, Field, Heading } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";

/**
 * The question before "End membership", in place, with a box for a few words to the member
 * (plans/196-a-message-when-she-ends-a-membership.md; the founder, 30 December 2026: an optional message in the
 * confirmation step "would soften the blow"). It stands where the red button stood: no box over the screen
 * (plans/172-no-centre-pop-ups.md), as the question before an invitation does (./invite-ask.tsx). Every word is the
 * server's.
 *
 * It stays while the ending is on its way and after a refusal (a word that is not allowed), with what she typed
 * still in the box; the row goes with the membership once it has ended. Its own "End membership" takes no press in
 * its first moments: the second press of a double press is not a "yes".
 */
export function EndAsk({ sure, box, busy, disabled, onEnd, onNotYet }: { sure: AppSure; box: { hint: string; max: number }; busy: boolean; disabled: boolean; /** "End membership", with what she wrote (it may be empty). */ onEnd: (message: string) => void; onNotYet: () => void }) {
  const [message, setMessage] = useState("");
  // (The moment it opened, taken once when the question is first drawn.)
  const [openedAt] = useState(() => Date.now());
  return (
    <>
      <Heading>{sure.title}</Heading>
      <Sentence parts={sure.words} />
      <Field label={box.hint} value={message} onChangeText={setMessage} maxLength={box.max} multiline editable={!busy && !disabled} />
      <Button label={sure.yes} kind="danger" busy={busy} disabled={disabled} onPress={() => (endPressCounts(openedAt, Date.now()) ? onEnd(message) : undefined)} />
      <Button label={sure.no} kind="plain" disabled={busy || disabled} onPress={onNotYet} />
    </>
  );
}
