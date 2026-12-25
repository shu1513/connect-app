import type { Metadata } from "next";
import { ConnectionTest } from "@/components/connection-test";
import { SitePage } from "@/components/site-page";
import { testBoxSaid } from "@/lib/connection/words";
import { viewerLanguage } from "@/lib/language";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";

/** The page's name is the Hosting page's word for the link that leads here (the area "hosting"): a sentence stands once. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "hosting").testConnection };
}

/** The connection check on a page of its own, for any time: well before a call, or before switching on "available now". */
export default async function ConnectionTestPage() {
  await requireUser("/connection-test");
  // Every sentence in the reader's language (plans/171-the-app-in-your-language/04-everything-else.md, piece 4j).
  const language = await viewerLanguage();
  const said = words(language, "connection");
  const name = words(language, "hosting").testConnection;
  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">{name}</h1>
      {/* One line (the founder, 21 December 2026: less to read). */}
      <p className="mt-2 text-sm opacity-80">{said.takes}</p>
      <ConnectionTest said={testBoxSaid(said, name)} />
    </SitePage>
  );
}
