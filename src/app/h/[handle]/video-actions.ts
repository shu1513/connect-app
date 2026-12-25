"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { withNotice } from "@/lib/notice";
import { setPostHidden } from "@/lib/posts/sources";
import { accountsSaid } from "@/lib/profiles/accounts-said";
import { requireActiveUser } from "@/lib/session";

/**
 * "Hide" and "Show again" under one of her own videos, on her own page (plans/103-new-videos-as-posts.md). Whose
 * post it is is decided on the server from who is signed in: the form only names the post.
 */
export async function setVideoHidden(formData: FormData) {
  const user = await requireActiveUser();
  const hidden = formData.get("hidden") === "1";
  const now = await setPostHidden(user.id, String(formData.get("id") ?? ""), hidden);
  const [mine] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, user.id));
  // Said in the reader's language, and it travels in the address so (plans/171, piece 3e).
  redirect(withNotice(mine ? `/h/${mine.handle}` : "/host", (await accountsSaid()).videoHidden(hidden, now)));
}
