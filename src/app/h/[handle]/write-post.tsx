"use client";

import { useActionState, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { boxEmptySaid, countSaidOf, type PostsSaid } from "@/lib/home/text-post-words";
import { lengthOf, readWords, TEXT_POSTS, type WriteBoxState } from "@/lib/posts/text-rules";
import { HostPhoto } from "@/components/host-photo";
import { warm } from "@/components/warm-ui";
import { writePostAction } from "./text-post-actions";

const subscribe = () => () => {};

/**
 * Where a host writes a post, on her own page and on her home page (plans/144-text-posts-by-hosts.md, "The friendlier look" and part 3): her round
 * photo beside one quiet line with the grey words "What's new, Hana?". The line is a few lines tall once she has
 * typed, and grows with her words (the browser's own `field-sizing`; a browser that does not know it keeps the few
 * lines and scrolls). It is not taller for having the keyboard alone: it would shrink again at a press on "Post",
 * and the button would move away under the finger. Only she is handed it. No heading and no sentence that explains a rule: a rule is said when
 * she breaks it. It answers in place: after a refusal her words are still in the line, with the sentence that
 * says why.
 *
 * The count stands beside "Post" once she has typed ("482 left", red near the end, "3 over" past it). It is made
 * with the reading the server uses, so "12 over" here is the "512" in the server's sentence. The line has no limit
 * of its own: she can write past 500 and is told, instead of having her words cut. Without script there is no
 * count, because it could not move.
 *
 * `locked`: she has not passed the ID check, or two of her posts were taken down. The line is closed and has no
 * "Post"; what stands under it (`children`) says why, with the way to the check.
 * Whether she may post is decided on the server each time (`writeTextPost`); this only says so before it.
 *
 * `page`: only on her home page, the way to her own page. Her new post is not in her own feed (she does not follow
 * herself), so the answer after a post that went through leads to where it stands, and where "Delete" is.
 *
 * The form is the server's own step, handed over as it is: it also posts before this page's script has loaded.
 *
 * `said`: the area "posts" in the reader's language, which the page that draws the line hands in (`postsSaid`,
 * src/lib/posts/post-said.ts; plans/171, piece 3u).
 */
export function WritePost({ owner, locked, name, photoId, page, said, children }: { /** Whose line this is: the account it was drawn for. */ owner: string; locked: boolean; name: string; photoId: string | null; page?: string; said: PostsSaid; children?: ReactNode }) {
  const [state, formAction, pending] = useActionState<WriteBoxState, FormData>(writePostAction, { error: null, done: null, draft: "" });
  // How long the words in the line are, once she has typed since the server's last answer.
  const [typed, setTyped] = useState<{ since: WriteBoxState; length: number } | null>(null);
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const count = countSaidOf(typed?.since === state ? typed.length : inBrowser ? lengthOf(readWords(state.draft)) : 0, TEXT_POSTS.wordsMax, TEXT_POSTS.countRedFrom, said);
  const ask = boxEmptySaid(name, said);
  return (
    <form action={formAction} className={`${page ? "" : "mt-4 "}flex gap-3 text-sm`} data-write-post={locked ? "locked" : "open"}>
      {/* The home page draws nothing again after "Post": her post is on her page, not here. */}
      {page && <input type="hidden" name="from" value="home" />}
      {/* Who the line was drawn for. Someone else signed in since, from another tab: her words are not posted as the other's. */}
      <input type="hidden" name="as" value={owner} />
      <HostPhoto photoId={photoId} name={name} small />
      <div className="min-w-0 flex-1">
        <fieldset disabled={locked} className="contents">
          <textarea
            dir="auto"
            name="words"
            rows={1}
            aria-label={ask}
            placeholder={ask}
            defaultValue={state.draft}
            readOnly={pending}
            onChange={(event) => setTyped({ since: state, length: lengthOf(readWords(event.target.value)) })}
            className="block min-h-11 w-full resize-none field-sizing-content rounded-3xl border border-transparent bg-stone-100 px-4 py-2 text-base text-stone-900 placeholder:text-stone-500 focus:bg-white focus-visible:outline-2 focus-visible:outline-[#c2410c] disabled:cursor-not-allowed disabled:border-dashed disabled:border-stone-300 disabled:bg-transparent disabled:placeholder:text-stone-400 [&:not(:placeholder-shown)]:min-h-24"
          />
          {!locked && (
            <div className="mt-2 flex items-center justify-end gap-3">
              {count && (
                <span className={count.red ? "font-semibold text-red-700" : "text-stone-600"} data-post-count>
                  {count.words}
                </span>
              )}
              <button type="submit" disabled={pending} className={warm.button}>
                {said.words.post}
              </button>
            </div>
          )}
          {state.error && (
            <p role="alert" className="mt-2 rounded border border-red-600 p-3" data-post-error>
              {state.error}
            </p>
          )}
          {state.done && (
            <p role="status" className="mt-2 rounded border border-neutral-400 p-3" data-post-done>
              {state.done}
              {page && (
                <>
                  {" "}
                  <Link href={page} className="underline underline-offset-2" data-post-see>
                    {said.words.seePost}
                  </Link>
                </>
              )}
            </p>
          )}
        </fieldset>
        {children}
      </div>
    </form>
  );
}
