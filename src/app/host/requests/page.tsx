import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/site-page";
import { LocalTime } from "@/components/local-time";
import { waitingForHost } from "@/lib/booking/bookings";
import { openProposalsOfHost, proposalPath } from "@/lib/booking/proposals";
import { PROPOSAL_WORDS } from "@/lib/booking/proposal-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { readNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { EarlierRequests } from "./earlier-requests";
import { RequestList } from "./request-list";

export const metadata: Metadata = { title: "Requests for calls" };

/** The requests a host has to answer. Requests for the same time sit together. */
export default async function HostRequestsPage(props: PageProps<"/host/requests">) {
  const user = await requireUser("/host/requests");
  const query = await props.searchParams;
  const notice = readNotice("/host/requests", query);
  // "Invite" on one of the earlier requests (plans/155, part 2): the form opens under that person.
  const inviteId = typeof query.invite === "string" ? query.invite : null;
  const waiting = await waitingForHost(user.id);
  // The times she proposed that still wait for the person's choice (plans/131): each leads to its page, where she can take it back.
  const proposed = await openProposalsOfHost(user.id, new Date());
  // Times a customer proposed for a booked call are not here (plans/143, rule A): they are on that call, under
  // "Upcoming calls" on the home page. The title counts only requests.

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10">
      <p className="text-sm">
        <Link href="/host" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Hosting
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">{WAITING_WORDS.title(waiting.length)}</h1>
      {/* No lines of explanation under the title: the buttons say what can be done (the founder, 15 December 2026). */}

      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      {waiting.length === 0 && <p className="mt-6 text-sm opacity-70">{WAITING_WORDS.empty}</p>}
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

      {/* The people whose request ended without a call from her side, whom she can invite once (plans/155, part 2). */}
      <EarlierRequests hostId={user.id} inviteId={inviteId} />
    </SitePage>
  );
}
