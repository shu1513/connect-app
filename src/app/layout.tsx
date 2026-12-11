import type { Metadata } from "next";
import { NowKeeper } from "@/components/now-keeper";
import "./globals.css";
import { APP_NAME } from "@/lib/home/app-name";

export const metadata: Metadata = {
  // Each page gives its own name; the site name is added after it.
  title: { default: APP_NAME, template: `%s — ${APP_NAME}` },
  description: "Private one-to-one video calls.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {/* A host's "Available now" lives here, around all pages: it goes on while she moves between them (plans/89-available-now-everywhere.md). */}
        <NowKeeper>{children}</NowKeeper>
      </body>
    </html>
  );
}
