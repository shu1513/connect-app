import { router } from "expo-router";
import { useRef, useState } from "react";
import type { AppConversationOpened } from "../../../src/lib/app-door/types";
import { ask } from "@/lib/api";
import { UNREACHABLE } from "@/lib/api-rules";
import { isConversationOpened } from "@/lib/conversation-rules";
import { useWatch } from "@/lib/here";
import { useOpening } from "@/lib/opening";
import { Button, Notice } from "@/ui/pieces";

/**
 * "Write to …" (plans/45-phone-apps/17b-messages-between-two-people.md, decision 10): the way from
 * a call into the conversation of its two people, and, for a host on Contacts, from a past
 * customer. The app names the call, or the person by the mark her own list sent for him, and
 * nothing else; who the two are, and whether they may write at all, is worked out on the server.
 * A refusal makes nothing and is said in the server's sentence. A screen shows this only where
 * the server offered it.
 */
export function WriteTo({ label, says, ...from }: { label: string; /** What a screen reader hears in place of a short label: "Message Sam Carter" for "Message". */ says?: string } & ({ callId: string } | { contact: string } | { /** "Message" on a host's page: her handle. */ host: string })) {
  const { refresh: askOpening } = useOpening();
  const watch = useWatch();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const acting = useRef(false);

  async function open() {
    if (acting.current) return;
    acting.current = true;
    // The conversation is opened only on the screen the button was pressed on, for the person who pressed it.
    const still = watch();
    setBusy(true);
    setSaid(null);
    const answer = await ask<AppConversationOpened>("/api/app/conversations", { body: "callId" in from ? { call: from.callId } : "contact" in from ? { contact: from.contact } : { host: from.host } });
    acting.current = false;
    setBusy(false);
    if (!still()) return;
    if (answer.ok && isConversationOpened(answer.data)) {
      router.push({ pathname: "/conversations/[id]", params: { id: answer.data.id } });
      return;
    }
    setSaid(answer.ok ? UNREACHABLE : answer.message);
    // Something is wrong with the sign-in, this copy of the app, or the apps' switch: the opening question says what.
    if (!answer.ok && answer.code !== "not_valid" && answer.code !== "unreachable") void askOpening();
  }

  return (
    <>
      {said ? <Notice>{said}</Notice> : null}
      <Button label={label} says={says} kind="plain" busy={busy} onPress={() => void open()} />
    </>
  );
}
