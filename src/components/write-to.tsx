import { openConversationAction } from "@/app/conversations/actions";
import { messageToSaid } from "@/lib/home/home-host-words";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

/**
 * "Write to …": the way into the conversation of a pair (plans/49-messaging.md). A small form,
 * not a link, because opening may make the conversation's row. The form names a call, or, for a
 * host beside a past customer, that customer; who is the host and whether the two may write at
 * all is worked out on the server. On a host's own page it names her ("Message", for someone who has
 * had a call with her).
 *
 * A page draws this only while messages are switched on, and inside a block of its own, never
 * inside a paragraph: a form cannot sit in one.
 *
 * The button says its words in the reader's language, which it asks for itself, so no page that draws it has to
 * hand anything over (plans/171, part 4, piece 4e). "Message" and "Message Sam" are the words of the box "Follow
 * up" on a host's home page (the area "home-host"): a sentence stands once.
 */
export async function WriteTo(props: { name: string; back: string; /** The button's look, where it stands beside another button and must match it. */ className?: string; /** Just "Message", where the name stands right above the button (plans/139, rule 2). */ short?: boolean } & ({ callId: string } | { customerId: string } | { hostId: string })) {
  const language = await viewerLanguage();
  const said = words(language, "home-host");
  const full = messageToSaid(said, props.name, language);
  return (
    <form action={openConversationAction} data-write-to>
      {"callId" in props ? <input type="hidden" name="callId" value={props.callId} /> : "customerId" in props ? <input type="hidden" name="customerId" value={props.customerId} /> : <input type="hidden" name="hostId" value={props.hostId} />}
      <input type="hidden" name="back" value={props.back} />
      <button type="submit" aria-label={props.short ? full : undefined} className={props.className ?? "rounded border border-neutral-500 px-3 py-1.5 text-sm"}>
        {props.short ? said.message : full}
      </button>
    </form>
  );
}
