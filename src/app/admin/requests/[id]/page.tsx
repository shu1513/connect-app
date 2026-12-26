import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LocalTime } from "@/components/local-time";
import { requestForStaff } from "@/lib/admin/person";
import { personAddress } from "@/lib/admin/search-rules";
import { STAGE_WORDS } from "@/lib/admin/words";
import { formatMoney } from "@/lib/payments/access";
import { requireAdmin } from "@/lib/session";
import { AdminFrame } from "../../admin-frame";

export const metadata: Metadata = { title: "A request" };
export const dynamic = "force-dynamic";

/**
 * A request for a call, for staff to read (plans/178-admin-for-a-support-team.md, part 1). The request's own page
 * is for its two people, so a link to it from a report gave staff "not found". This page only reads: it has no
 * button.
 */
export default async function AdminRequestPage(props: PageProps<"/admin/requests/[id]">) {
  await requireAdmin();
  const request = await requestForStaff((await props.params).id);
  if (!request) notFound();
  const person = (id: string, name: string) => (
    <Link href={personAddress(id) ?? "/admin/people"} className="underline underline-offset-2">
      {name}
    </Link>
  );
  const line = "flex flex-wrap gap-x-2 py-1";

  return (
    <AdminFrame className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold">A request</h1>
      <dl className="mt-4 divide-y divide-neutral-300/40 text-sm" data-admin-request={request.id}>
        <div className={line}>
          <dt className="w-32 opacity-70">Customer</dt>
          <dd>{person(request.customerId, request.customerName)}</dd>
        </div>
        <div className={line}>
          <dt className="w-32 opacity-70">Host</dt>
          <dd>{person(request.hostId, request.hostName)}</dd>
        </div>
        <div className={line}>
          <dt className="w-32 opacity-70">When</dt>
          <dd>
            <LocalTime iso={request.startsAt.toISOString()} minutes={request.lengthMinutes} year />
          </dd>
        </div>
        <div className={line}>
          <dt className="w-32 opacity-70">Price</dt>
          <dd>
            {formatMoney(request.totalCents)}
            {(request.memberMinutes ?? 0) > 0 ? ` · ${request.memberMinutes} member minutes` : ""}
          </dd>
        </div>
        <div className={line}>
          <dt className="w-32 opacity-70">Where it stands</dt>
          <dd data-admin-request-stage={request.stage}>
            {STAGE_WORDS[request.stage] ?? request.stage}
            {request.endedReason ? ` (${request.endedReason})` : ""}
          </dd>
        </div>
        {request.requestedAt && (
          <div className={line}>
            <dt className="w-32 opacity-70">Asked</dt>
            <dd>
              <LocalTime iso={request.requestedAt.toISOString()} year />
            </dd>
          </div>
        )}
        {request.endedAt && (
          <div className={line}>
            <dt className="w-32 opacity-70">Ended</dt>
            <dd>
              <LocalTime iso={request.endedAt.toISOString()} year />
            </dd>
          </div>
        )}
        {request.note && (
          <div className={line}>
            <dt className="w-32 opacity-70">Customer&apos;s note</dt>
            <dd className="min-w-0 flex-1 whitespace-pre-line break-words">{request.note}</dd>
          </div>
        )}
        {request.hostNote && (
          <div className={line}>
            <dt className="w-32 opacity-70">Host&apos;s note</dt>
            <dd className="min-w-0 flex-1 whitespace-pre-line break-words">{request.hostNote}</dd>
          </div>
        )}
        {request.callId && (
          <div className={line}>
            <dt className="w-32 opacity-70">Its call</dt>
            <dd>
              <Link href={`/calls/${request.callId}/results`} className="underline underline-offset-2">
                The call&apos;s record
              </Link>
            </dd>
          </div>
        )}
      </dl>
    </AdminFrame>
  );
}
