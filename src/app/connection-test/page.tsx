import type { Metadata } from "next";
import { ConnectionTest } from "@/components/connection-test";
import { SitePage } from "@/components/site-page";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Test your connection" };

/** The connection check on a page of its own, for any time: well before a call, or before switching on "available now". */
export default async function ConnectionTestPage() {
  await requireUser("/connection-test");
  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Test your connection</h1>
      {/* One line (the founder, 21 December 2026: less to read). */}
      <p className="mt-2 text-sm opacity-80">Takes about 12 seconds.</p>
      <ConnectionTest />
    </SitePage>
  );
}
