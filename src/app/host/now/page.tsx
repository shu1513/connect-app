import type { Metadata } from "next";
import Link from "next/link";
import { offerOf } from "@/lib/booking/bookings";
import { liveForHost } from "@/lib/booking/now";
import { NOW } from "@/lib/booking/now-rules";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { requireActiveUser } from "@/lib/session";
import { NowPanel } from "./now-panel";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = { title: "Available now" };

export const dynamic = "force-dynamic";

/** The host's live page: switch "available now" on, and answer people asking for a call right away. */
export default async function HostNowPage() {
  const user = await requireActiveUser("/host/now");
  const offer = await offerOf(user.id);
  const initial = await liveForHost(user.id, new Date());

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Hosting
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{NOW_WORDS.title}</h1>
      <p className="mt-2 text-sm opacity-80">{NOW_WORDS.intro}</p>
      <p className="mt-2 text-sm">
        <Link href="/connection-test" className="underline underline-offset-2">
          Test your connection
        </Link>{" "}
        <span className="opacity-70">before you switch it on.</span>
      </p>
      {!offer ? (
        <p className="mt-6 rounded border border-neutral-400 p-3 text-sm">{NOW_WORDS.notApproved}</p>
      ) : !offer.canTakePaid ? (
        <p className="mt-6 rounded border border-neutral-400 p-3 text-sm">{NOW_WORDS.noPayout("website")}</p>
      ) : (
        <NowPanel initial={initial} durations={NOW.durations} />
      )}
    </SitePage>
  );
}
