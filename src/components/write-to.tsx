import { openConversationAction } from "@/app/conversations/actions";
import { CONVERSATION_WORDS } from "@/lib/conversations/words";

/**
 * "Write to …": the way into the conversation of a pair (plans/49-messaging.md). A small form,
 * not a link, because opening may make the conversation's row. The form names a call, or, for a
 * host beside a past customer, that customer; who is the host and whether the two may write at
 * all is worked out on the server. On a host's own page it names her ("Message", for someone who has
 * had a call with her).
 *
 * A page draws this only while messages are switched on, and inside a block of its own, never
 * inside a paragraph: a form cannot sit in one.
 */
export function WriteTo(props: { name: string; back: string; /** The button's look, where it stands beside another button and must match it. */ className?: string; /** Just "Message", where the name stands right above the button (plans/139, rule 2). */ short?: boolean } & ({ callId: string } | { customerId: string } | { hostId: string })) {
  return (
    <form action={openConversationAction} data-write-to>
      {"callId" in props ? <input type="hidden" name="callId" value={props.callId} /> : "customerId" in props ? <input type="hidden" name="customerId" value={props.customerId} /> : <input type="hidden" name="hostId" value={props.hostId} />}
      <input type="hidden" name="back" value={props.back} />
      <button type="submit" aria-label={props.short ? CONVERSATION_WORDS.messageTo(props.name) : undefined} className={props.className ?? "rounded border border-neutral-500 px-3 py-1.5 text-sm"}>
        {props.short ? CONVERSATION_WORDS.message : CONVERSATION_WORDS.write(props.name)}
      </button>
    </form>
  );
}
