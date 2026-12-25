import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import type { AppPostDone } from "@/lib/app-door/types";
import { writeRefusedWords, writeTextPost } from "@/lib/posts/text";
import { TEXT_POSTS } from "@/lib/posts/text-rules";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";

/**
 * "Post" in the line a host writes in, from the phone app (plans/144-text-posts-by-hosts.md, part 4), on the
 * function the website's line calls:
 *
 *   POST /api/app/posts/text   { words }
 *
 * Who may post and what a post may hold is decided in `writeTextPost`, from who is signed in: the app only carries
 * the words. A post that is not taken is answered with the sentence that says why; the app keeps her words in the
 * line. Not asked which copy of the app this is: that only decides what is sent to a phone.
 */
/** Forty times the longest post: room for a paste with many spaces and line breaks, which do not count. */
const RAW_MAX = 20_000;

export async function POST(request: Request) {
  const asked = await appRequest(request, "active");
  if (asked instanceof Response) return asked;
  const sent = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (typeof sent.words !== "string") return refuse("not_valid", undefined, undefined, asked.language);
  // Every sentence she is answered with is said in her language (plans/171, piece 3u).
  const refusals = words(asked.language, "posts-refusals");
  // How long a post may be is said by `writeTextPost`, in its own sentence. Something far longer than any post is
  // not read at all (reading it costs the server work): it gets that same sentence, with its length as it was sent.
  if (sent.words.length > RAW_MAX) return refuse("not_valid", say(refusals.tooLong, { max: TEXT_POSTS.wordsMax, has: sent.words.length }, asked.language), undefined, asked.language);
  try {
    const result = await writeTextPost(asked.person!.id, sent.words.replace(/\r\n?/g, "\n"));
    if (!result.ok) return refuse("not_valid", writeRefusedWords(result, asked.language), undefined, asked.language);
    return answer({ said: words(asked.language, "posts").posted } satisfies AppPostDone);
  } catch (error) {
    // Never the error itself: a database error carries the statement's values, which here are the words she wrote.
    const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
    console.error(`[posts] could not save a text post from the app (${error instanceof Error ? error.name : "unknown error"}${typeof code === "string" ? `, database code ${code}` : ""})`);
    return refuse("not_valid", refusals.wrong, undefined, asked.language);
  }
}
