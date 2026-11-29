import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site-page";
import type { Part } from "@/lib/booking/book-words";
import { gatherOfferChange } from "@/lib/membership/host-page";
import { HOST_WORDS } from "@/lib/membership/host-words";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { saveMembershipAction } from "../membership-actions";

export const metadata: Metadata = { title: "Your membership: what this change does" };

export const dynamic = "force-dynamic";

/** A sentence given in parts, as the browser draws it. (The words are the ones the phone app is to be sent: src/lib/membership/host-words.ts. None of this page's names a moment.) */
function Parts({ parts }: { parts: Part[] }) {
  return <>{parts.map((part, at) => (typeof part === "string" ? part : "bold" in part ? <strong key={at}>{part.bold}</strong> : null))}</>;
}

/**
 * The page a host sees before a change to her membership is saved (the rulebook's "Changing the
 * membership" and "Switching the offer off"): what it does, with numbers, worked out on the server
 * by the same function that saving uses, and a "Save this change" button. The button carries the
 * proposed values and a short mark of what was shown here; if anything changed meanwhile, saving
 * shows this page again. Nothing is kept anywhere between the two pages, and nothing is saved by
 * opening this one. Every figure is worked out by the one reading the phone app is to use too
 * (src/lib/membership/host-page.ts).
 */
export default async function MembershipChangePage(props: PageProps<"/host/membership">) {
  const user = await requireUser("/host");
  const query = await props.searchParams;
  const notice = readNotice("/host/membership", query);
  const back = (
    <p className="text-sm">
      <Link href="/host#membership" className="inline-flex min-h-11 items-center underline underline-offset-2">
        ← Hosting, Membership
      </Link>
    </p>
  );
  // The price comes as the host typed it, in dollars: the reading turns it into cents.
  const page = await gatherOfferChange(user.id, { on: query.on === "1", price: query.price, minutes: query.minutes });

  if (page.kind === "cannot_save") {
    return (
      <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
        {back}
        <h1 className="mt-4 text-2xl font-semibold">{HOST_WORDS.cannotSaveTitle}</h1>
        <p role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
          {page.problem ?? HOST_WORDS.enterPriceAndTime}
        </p>
        <p className="mt-4 text-sm">{HOST_WORDS.nothingChanged}</p>
      </SitePage>
    );
  }

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      {back}
      <h1 className="mt-4 text-2xl font-semibold">{HOST_WORDS.changeTitle(page.what)}</h1>

      {notice && (
        <p role="alert" className="mt-4 rounded border border-red-600 p-3 text-sm">
          {notice}
        </p>
      )}

      {page.nothingChanges ? (
        <p className="mt-4 text-sm">{HOST_WORDS.nothingToSave}</p>
      ) : (
        <>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
            {(page.what === "switch_off" ? HOST_WORDS.offPoints(page) : HOST_WORDS.changePoints(page)).map((point, at) => (
              <li key={at}>
                <Parts parts={point} />
              </li>
            ))}
          </ul>

          <form action={saveMembershipAction} className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            {page.save.on && <input type="hidden" name="on" value="1" />}
            <input type="hidden" name="priceCents" value={page.save.priceCents} />
            <input type="hidden" name="minutes" value={page.save.minutes} />
            {/* What this page showed. If anything changed since, nothing is saved and this page is shown again. */}
            <input type="hidden" name="mark" value={page.save.mark} />
            <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {HOST_WORDS.save}
            </button>
            <Link href="/host#membership" className="inline-flex min-h-11 items-center underline underline-offset-2">
              {HOST_WORDS.doNotChange}
            </Link>
          </form>
        </>
      )}
    </SitePage>
  );
}
