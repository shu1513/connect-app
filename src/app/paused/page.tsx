import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { pauseReasonLine } from "@/lib/safety/paused-words";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { requireUser } from "@/lib/session";
import { Marked } from "@/components/marked";
import { SitePage } from "@/components/site-page";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "paused-account-terms").title };
}

/**
 * What a paused person sees when they try to book, host or join.
 *
 * Every sentence is said in the reader's language (plans/171-the-app-in-your-language/04-everything-else.md, piece
 * 4i; the area "paused-account-terms"). The reason is kept in English as it was written at the pause; what the
 * person reads is looked up from it (src/lib/safety/paused-words.ts), and a reason the founder typed is shown as typed.
 */
export default async function PausedPage() {
  const user = await requireUser();
  if (!user.paused) redirect("/");
  const [row] = await db.select({ reason: schema.user.pausedReason }).from(schema.user).where(eq(schema.user.id, user.id));
  const language = await viewerLanguage();
  const said = words(language, "paused-account-terms");
  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-16">
      <h1 className="text-2xl font-semibold">{said.title}</h1>
      <p className="mt-4 text-sm">{said.canStill}</p>
      {row?.reason && <p className="mt-3 text-sm">{pauseReasonLine(said, row.reason, language)}</p>}
      <p className="mt-3 text-sm">
        <Marked
          sentence={say(said.mistake, { supportEmail: SUPPORT_EMAIL }, language)}
          marks={{
            mail: (address) => (
              <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-2">
                {address}
              </a>
            ),
          }}
        />
      </p>
    </SitePage>
  );
}
