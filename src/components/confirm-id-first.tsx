import Link from "next/link";
import type { BookSaid } from "@/lib/booking/book-words";
import { confirmIdWordsSaid } from "@/lib/booking/book-words";
import { say } from "@/lib/home/say";
import { SitePage } from "./site-page";

/**
 * Shown in place of a booking form when the customer must pass the identity check first: before a
 * free call, or because this host only takes people who have passed it. The link carries the page
 * to come back to. The sentences are the phone app's too (the area "booking").
 *
 * `said`: the words in the reader's language (`bookSaid`), or the English ones for a page that is not moved yet.
 */
export function ConfirmIdFirst({ reason, hostName, next, said }: { reason: "free" | "host"; hostName: string; next: string; said: BookSaid }) {
  const words = said.book.confirmId;
  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{words.title}</h1>
      <p className="mt-4 text-sm">{confirmIdWordsSaid(said, reason, hostName)}</p>
      <p className="mt-2 text-sm opacity-70">{say(words.small, { host: hostName }, said.language)}</p>
      <p className="mt-4 text-sm">
        <Link href={`/identity?next=${encodeURIComponent(next)}`} className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
          {words.button}
        </Link>
      </p>
    </SitePage>
  );
}
