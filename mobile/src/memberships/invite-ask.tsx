import { useState } from "react";
import type { AppInviteAsk } from "../../../src/lib/app-door/types";
import { Button, Field, Heading, Words } from "@/ui/pieces";

/**
 * What "Invite Sam to my membership" asks, in place, before anything is sent (plans/195-invite-with-a-message.md; the
 * founder, 30 December 2026): what her members pay and get, a box for a few words to this person, "Invite" and
 * "Not now". It stands where the button stood: no box over the screen (plans/172-no-centre-pop-ups.md). Every word
 * is the server's.
 *
 * It stays while the invitation is on its way and after a refusal, with what she typed still in the box; the screen
 * takes it away when the server's answer no longer offers the button.
 */
export function InviteAsk({ ask, busy, disabled, onInvite, onNotNow }: { ask: AppInviteAsk; busy: boolean; disabled: boolean; /** "Invite", with what she wrote (it may be empty). */ onInvite: (message: string) => void; onNotNow: () => void }) {
  const [message, setMessage] = useState("");
  return (
    <>
      <Heading>{ask.title}</Heading>
      <Words>{ask.what}</Words>
      <Field label={ask.hint} value={message} onChangeText={setMessage} maxLength={ask.max} multiline editable={!busy && !disabled} />
      <Button label={ask.yes} busy={busy} disabled={disabled} onPress={() => onInvite(message)} />
      <Button label={ask.notNow} kind="plain" disabled={busy || disabled} onPress={onNotNow} />
    </>
  );
}
