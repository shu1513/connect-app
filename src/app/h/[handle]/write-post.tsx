"use client";

import { useActionState, useState } from "react";
import { lengthOf, readWords, TEXT_POSTS, type WriteBoxState } from "@/lib/posts/text-rules";
import { TEXT_WORDS } from "@/lib/posts/words";
import { warm } from "@/components/warm-ui";
import { writePostAction } from "./text-post-actions";

/**
 * The box "Write a post" on a host's own page (plans/144-text-posts-by-hosts.md). Only she is handed it. It
 * answers in place: after a refusal her words are still in the box, with the sentence that says why.
 *
 * The count is made with the reading the server uses, so "512" here is the "512" in the server's sentence. The
 * field has no limit of its own: she can write past 500 and is told, instead of having her words cut.
 *
 * `locked`: she has not passed the ID check, or two of her posts were taken down. The box is greyed and cannot be
 * used; the line under it says why.
 * Whether she may post is decided on the server each time (`writeTextPost`); this only says so before it.
 *
 * The form is the server's own step, handed over as it is: it also posts before this page's script has loaded.
 */
export function WritePost({ locked }: { locked: boolean }) {
  const [state, formAction, pending] = useActionState<WriteBoxState, FormData>(writePostAction, { error: null, done: null, draft: "" });
  // How long the words in the box are, once she has typed since the server's last answer.
  const [typed, setTyped] = useState<{ since: WriteBoxState; length: number } | null>(null);
  const length = typed?.since === state ? typed.length : lengthOf(readWords(state.draft));
  const max = TEXT_POSTS.wordsMax;
  return (
    <form action={formAction} className={`mt-3 text-sm${locked ? " opacity-40" : ""}`} data-write-post={locked ? "locked" : "open"}>
      <fieldset disabled={locked} className="contents">
        <label className="block">
          <span className="block text-base font-semibold">{TEXT_WORDS.boxTitle}</span>
          <textarea
            name="words"
            rows={3}
            placeholder={TEXT_WORDS.boxEmpty}
            defaultValue={state.draft}
            readOnly={pending}
            onChange={(event) => setTyped({ since: state, length: lengthOf(readWords(event.target.value)) })}
            className={`${warm.input} mt-2 block`}
          />
        </label>
        <p className="mt-1 flex flex-wrap justify-between gap-x-4">
          <span className="opacity-70">{TEXT_WORDS.boxUnder(max)}</span>
          <span className={length > max ? "font-semibold text-red-700" : "opacity-70"} data-post-count>
            {TEXT_WORDS.count(length, max)}
          </span>
        </p>
        {state.error && (
          <p role="alert" className="mt-2 rounded border border-red-600 p-3" data-post-error>
            {state.error}
          </p>
        )}
        {state.done && (
          <p role="status" className="mt-2 rounded border border-neutral-400 p-3" data-post-done>
            {state.done}
          </p>
        )}
        <p className="mt-3">
          <button type="submit" disabled={pending} className={warm.button}>
            {TEXT_WORDS.post}
          </button>
        </p>
      </fieldset>
    </form>
  );
}
