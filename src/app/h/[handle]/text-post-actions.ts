"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { deleteTextPost, writeRefusedWords, writeTextPost } from "@/lib/posts/text";
import type { WriteBoxState } from "@/lib/posts/text-rules";
import { words } from "@/words/areas";
import { getUser, requireActiveUser } from "@/lib/session";

/**
 * "Post" in the line on her own page and on her home page (plans/144-text-posts-by-hosts.md). It answers in place:
 * after a post that went through the line is empty, and her own page is drawn again with the post; after a refusal
 * nothing is drawn again, and her words are still in the line, with the sentence that says why. Who may post, and
 * what a post may hold, is decided in `writeTextPost`: the form only carries the words, and whose post it is comes
 * from who is signed in.
 */
export async function writePostAction(_state: WriteBoxState, formData: FormData): Promise<WriteBoxState> {
  // A form sends line breaks as CRLF and the box shows them as LF: the words go back the way the box shows them.
  const draft = String(formData.get("words") ?? "").replace(/\r\n?/g, "\n");
  const refused = (error: string): WriteBoxState => ({ error, done: null, draft });
  // Every sentence she is answered with is said in her language (plans/171, piece 3u).
  const language = await viewerLanguage();
  const refusals = words(language, "posts-refusals");
  // Asked without sending the browser to the login page: someone whose login ran out while writing keeps her words.
  const user = await getUser();
  if (!user) return refused(refusals.signedOut);
  // The line was drawn for one person. When another has signed in since (two hosts at one browser, another tab), the
  // words the first one typed are not posted under the second one's name.
  if (formData.get("as") !== user.id) return refused(refusals.signedOut);
  try {
    const result = await writeTextPost(user.id, draft);
    if (!result.ok) return refused(writeRefusedWords(result, language));
    // The page is drawn again in the same answer, with the new post. Only after a post that went through: drawn
    // again after a refusal, the box could be gone (the switch turned off, her account paused while she wrote),
    // and with it her words and the sentence that says why.
    // Her home page is not drawn again: her post does not stand there, and a row of that page that waits for an
    // answer by itself must not be taken away under it (the page's own note on that). The form says where it is;
    // it decides nothing else.
    if (formData.get("from") !== "home") refresh();
    return { error: null, done: words(language, "posts").posted, draft: "" };
  } catch (error) {
    // Never the error itself: a database error carries the statement's values, which here are the words she wrote.
    const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
    console.error(`[posts] could not save a text post (${error instanceof Error ? error.name : "unknown error"}${typeof code === "string" ? `, database code ${code}` : ""})`);
    return refused(refusals.wrong);
  }
}

/** "Delete" under one of her own text posts, after the box that asks first. Whose post it is comes from who is signed in. */
export async function deletePostAction(formData: FormData) {
  const user = await requireActiveUser();
  // "deleted": gone for good. "kept": a post that someone reported is gone for everyone too, but the founder still looks at it (M9).
  const gone = await deleteTextPost(user.id, String(formData.get("id") ?? ""));
  const [mine] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // The notice travels in the address as a finished sentence, so it is written in her language before it leaves.
  const said = words(await viewerLanguage(), "posts");
  redirect(withNotice(mine ? `/h/${mine.handle}` : "/host", gone === "deleted" ? said.removed : gone === "kept" ? said.removedKept : said.notRemoved));
}
