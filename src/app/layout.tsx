import type { Metadata } from "next";
import { KeepSignedIn } from "@/components/keep-signed-in";
import { NotesSaid } from "@/components/notes-said";
import { NowKeeper } from "@/components/now-keeper";
import { PageLanguage } from "@/components/page-language";
import "./globals.css";
import { APP_NAME } from "@/lib/home/app-name";
import { directionOf } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { notesSaid } from "@/lib/people/notes-said";

export const metadata: Metadata = {
  // Each page gives its own name; the site name is added after it.
  title: { default: APP_NAME, template: `%s — ${APP_NAME}` },
  description: "Private one-on-one video calls.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The page says which language it is in, and Arabic is laid out from right to left (plans/171-the-app-in-your-language.md).
  const language = await viewerLanguage();
  return (
    <html lang={language} dir={directionOf(language)} className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {/* A host's "Available now" lives here, around all pages: it goes on while she moves between them (plans/89-available-now-everywhere.md). */}
        <PageLanguage language={language}>
          {/* A host's notes, said once for the parts that run in the browser (plans/171, piece 3t): they are drawn on many pages, and in the box of people asking right now, which lives here too. */}
          <NotesSaid said={notesSaid(language)}>
            <NowKeeper>{children}</NowKeeper>
          </NotesSaid>
        </PageLanguage>
        {/* A login lasts 30 days from the last visit: the browser asks the login tool to extend it (plans/03-accounts.md). */}
        <KeepSignedIn />
      </body>
    </html>
  );
}
