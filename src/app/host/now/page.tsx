import type { Metadata } from "next";
import Link from "next/link";
import { offerOf, payAfterFor } from "@/lib/booking/bookings";
import { db } from "@/db";
import { liveForHost } from "@/lib/booking/now";
import { NOW_WORDS } from "@/lib/booking/now-words";
import { hostIdStand, identityState } from "@/lib/safety/identity";
import { HOST_ID_WORDS } from "@/lib/safety/identity-words";
import { requireActiveUser } from "@/lib/session";
import { NowPanel } from "./now-panel";
import { HostIdNeeded } from "@/components/host-id-needed";
import { SlideSwitch } from "@/components/slide-switch";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = { title: "Available now" };

export const dynamic = "force-dynamic";

/** The host's live page: slide "available now" on or off, and answer people asking for a call right away. */
export default async function HostNowPage() {
  const user = await requireActiveUser("/host/now");
  const offer = await offerOf(user.id);
  const initial = await liveForHost(user.id, new Date());
  const toldAboutPayAfter = Boolean(offer && (await payAfterFor(db, offer)));
  // Only a host who has passed the identity check switches it on (plans/82-id-check-before-the-first-call.md): two
  // minutes to answer is too short for the check. For anyone else the switch is drawn greyed, with the way to the check.
  const idStand = hostIdStand(await identityState(user.id));

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Hosting
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{NOW_WORDS.title}</h1>
      <p className="mt-2 text-sm opacity-80">{NOW_WORDS.intro}</p>
      {/* Always here for a host who charges, while a call now is paid for after the call: she carries the loss of a card that fails, and is told beforehand (plans/85, decisions 11 and 18). */}
      {toldAboutPayAfter && (
        <div className="mt-3 rounded border border-neutral-400 p-3 text-sm" data-pay-after-host>
          <p>{NOW_WORDS.payAfterHost}</p>
          <p className="mt-2 opacity-80">{NOW_WORDS.payAfterHostFee}</p>
        </div>
      )}
      <p className="mt-2 text-sm">
        <Link href="/connection-test" className="underline underline-offset-2">
          Test your connection
        </Link>{" "}
        <span className="opacity-70">before you switch it on.</span>
      </p>
      {!offer ? (
        <p className="mt-6 rounded border border-neutral-400 p-3 text-sm">{NOW_WORDS.notApproved}</p>
      ) : idStand !== "passed" ? (
        <section className="mt-6 rounded border border-neutral-400 p-4" data-now-locked>
          <div className="opacity-40" aria-disabled="true">
            <div className="flex items-center justify-between gap-4">
              <p className="text-lg font-semibold">{NOW_WORDS.offHeading}</p>
              <SlideSwitch on={false} label={NOW_WORDS.slide} disabled />
            </div>
            <p className="mt-1 text-sm">{NOW_WORDS.offWords}</p>
          </div>
          <div className="mt-3">
            <HostIdNeeded stand={idStand} line={HOST_ID_WORDS.toUse} next="/host/now" />
          </div>
        </section>
      ) : !offer.canTakePaid ? (
        <p className="mt-6 rounded border border-neutral-400 p-3 text-sm">{NOW_WORDS.noPayout("website")}</p>
      ) : (
        <NowPanel initial={initial} toldAboutPayAfter={toldAboutPayAfter} />
      )}
    </SitePage>
  );
}
