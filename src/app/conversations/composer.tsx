"use client";

import { useActionState, useRef, useState } from "react";
import type { ComposerSaid } from "@/lib/home/messages-words";
import { sendAction } from "./actions";
import type { ComposerState } from "./composer-state";

/**
 * The box for writing a message. It answers in place, and what was typed is never lost: not over
 * a refusal, not when the conversation closes while someone is typing (the page asks the server
 * again every few seconds, and the other person may have blocked or switched off in the
 * meantime), and not when the server's answer never arrives. So the page always draws this, open
 * or not. While the conversation is closed it shows nothing, unless something was typed or
 * refused: then the words stay, to be copied.
 *
 * Whether this person may write is decided on the server each time (sendMessage); `open` only
 * says what was true when the page was drawn.
 *
 * Every message carries a once-only key made here. The key belongs to its words: it stays the
 * same until the server has said that the message with it went through, or until the words are
 * changed. So a press that is sent twice, or pressed again after an answer that was lost on the
 * way, makes one message; and words that were changed after a lost answer are sent as a message
 * of their own, never mistaken for the one before.
 *
 * `compact`: the open box as one line with "Send" beside it, for the bottom of a conversation (plans/202). Closed,
 * the box is the same either way.
 *
 * `max` is handed in by the page, and so is `said`: the box's sentences in the reader's language. This file runs
 * in the browser, which holds no translations (plans/171, part 4, piece 4e).
 */
export function Composer({ conversationId, said, max, open, compact = false }: { conversationId: string; said: ComposerSaid; max: number; open: boolean; compact?: boolean }) {
  const [state, formAction, pending] = useActionState<ComposerState, FormData>(send, { error: null, sentKey: null, draft: "" });
  const key = useRef<{ key: string; words: string } | null>(null);
  // How long the text in the box is, once the person has typed since the server's last answer.
  const [typed, setTyped] = useState<{ since: ComposerState; length: number } | null>(null);
  const hasText = (typed?.since === state ? typed.length : state.draft.length) > 0;

  /**
   * Asks the server, and catches an answer that never came (the connection dropped): the message
   * may or may not have been saved. The words go back into the box and the key is kept, so
   * pressing Send again sends those words under the same key, and they are saved once.
   */
  async function send(previous: ComposerState, formData: FormData): Promise<ComposerState> {
    const words = String(formData.get("text") ?? "").replace(/\r\n?/g, "\n");
    // A new key for a new message: the first one, after the server confirmed the last, and when the words changed.
    if (key.current === null || key.current.key === previous.sentKey || key.current.words !== words) key.current = { key: crypto.randomUUID(), words };
    formData.set("sendKey", key.current.key);
    try {
      return await sendAction(previous, formData);
    } catch {
      return { error: said.notConfirmed, sentKey: null, draft: words };
    }
  }

  if (!open && !hasText && !state.error) return null;

  // On a conversation's page (plans/202, rule C3): one line with "Send" beside it, at the bottom. Open and closed are
  // the same form around the same text area, so the words someone typed are still there to copy when the
  // conversation closes under them; closed, it only loses its button and says what the words are.
  if (compact) {
    return (
      <form action={formAction} className="pt-3 text-sm" data-composer={open ? "open" : "kept"}>
        <input type="hidden" name="conversationId" value={conversationId} />
        {!open && <p className="mb-2 font-semibold">{said.kept}</p>}
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{open ? said.label : said.kept}</span>
            <textarea dir="auto" name="text" rows={1} maxLength={max} required placeholder={open ? said.label : undefined} defaultValue={state.draft} readOnly={pending || !open} onChange={(event) => setTyped({ since: state, length: event.target.value.length })} className="block w-full resize-none rounded-3xl border border-[#d6d3d1] bg-white px-4 py-2.5" />
          </label>
          {open && (
            <button type="submit" disabled={pending} className="min-h-11 rounded-full bg-[#c2410c] px-5 font-bold text-white">
              {pending ? said.sending : said.send}
            </button>
          )}
        </div>
        {state.error && (
          <p role="alert" className="mt-2 rounded border border-red-600 p-3" data-send-error>
            {state.error}
          </p>
        )}
      </form>
    );
  }

  return (
    <form action={formAction} className="mt-6 text-sm" data-composer={open ? "open" : "kept"}>
      <input type="hidden" name="conversationId" value={conversationId} />
      <label className="block">
        <span className="block font-semibold">{open ? said.label : said.kept}</span>
        <textarea
          dir="auto"
          name="text"
          rows={3}
          maxLength={max}
          required
          defaultValue={state.draft}
          readOnly={pending || !open}
          onChange={(event) => setTyped({ since: state, length: event.target.value.length })}
          className="mt-2 w-full rounded border border-neutral-400 bg-transparent px-3 py-2"
        />
      </label>
      {state.error && (
        <p role="alert" className="mt-1 rounded border border-red-600 p-3" data-send-error>
          {state.error}
        </p>
      )}
      {open && (
        <p className="mt-2">
          <button type="submit" disabled={pending} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {pending ? said.sending : said.send}
          </button>
        </p>
      )}
    </form>
  );
}
