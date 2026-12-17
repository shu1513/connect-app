import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site-page";
import { LocalTime } from "@/components/local-time";
import { waitingForHost } from "@/lib/booking/bookings";
import { openProposalsOfHost, proposalPath } from "@/lib/booking/proposals";
import { choicesWaitingFor } from "@/lib/booking/waiting-choices";
import { HOME_LIST_WORDS } from "@/lib/home/words";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { RequestList } from "./request-list";

export const metadata: Metadata = { title: "Requests for calls" };

/** The requests a host has to answer. Requests for the same time sit together. */
export default async function HostRequestsPage(props: PageProps<"/host/requests">) {
  const user = await requireUser("/host/requests");
  const notice = readNotice("/host/requests", await props.searchParams);
  const waiting = await waitingForHost(user.id);
  // The times she proposed that still wait for the person's choice (plans/131): each leads to its page, where she can take it back.
  const proposed = await openProposalsOfHost(user.id, new Date());
  // The times a customer proposed for a booked call, which wait for her choice (plans/142, rule C): on top, and counted.
  const toChoose = (await choicesWaitingFor(user.id, new Date())).asHost;

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Hosting
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{WAITING_WORDS.title(waiting.length + toChoose.length)}</h1>
      {/* No lines of explanation under the title: the buttons say what can be done (the founder, 15 December 2026). */}

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {toChoose.length > 0 && (
        <ul className="mt-6 divide-y divide-[#e7e5e4] text-sm" data-host-choices>
          {toChoose.map((choice) => (
            <li key={choice.id} className="flex items-center gap-3 py-3" data-waiting-choice={choice.id}>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold">{choice.name}</p>
                <p>{HOME_LIST_WORDS.proposed}</p>
              </div>
              <Link href={choice.href} className="inline-flex min-h-11 shrink-0 items-center underline underline-offset-2">
                {HOME_LIST_WORDS.chooseTime}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {waiting.length === 0 && toChoose.length === 0 && <p className="mt-6 text-sm opacity-70">{WAITING_WORDS.empty}</p>}
      {waiting.length > 0 && (
        <div className="mt-6">
          <RequestList hostId={user.id} waiting={waiting} from="requests" />
        </div>
      )}

      {proposed.length > 0 && (
        <section className="mt-10" data-proposed-list>
          <h2 className="text-lg font-semibold">{PROPOSAL_WORDS.listTitle}</h2>
          <ul className="mt-2 divide-y divide-[#e7e5e4] text-sm">
            {proposed.map((one) => (
              <li key={one.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2">
                <span>
                  {PROPOSAL_WORDS.listLine(one.name)}
                  <LocalTime iso={one.expiresAt.toISOString()} />.
                </span>
                <Link href={proposalPath(one.id)} className="inline-flex min-h-11 items-center underline underline-offset-2">
                  {PROPOSAL_WORDS.listOpen}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </SitePage>
  );
}
