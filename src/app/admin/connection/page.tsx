import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { AdminFrame } from "../admin-frame";
import { readNotice } from "@/lib/notice";
import type { ServerRecord } from "@/lib/quality-member/record";
import { latestAutoAnswers } from "@/lib/quality-member/auto-answer";
import { latestRecordedCalls } from "@/lib/quality-member/save";
import { autoFacts } from "@/lib/quality-member/words";
import type { GradeTimes } from "@/lib/quality/summary";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Connection record" };
export const dynamic = "force-dynamic";

/** How many of the latest calls with a record are shown. */
const SHOWN = 20;

/** "2 min 10 s", "45 s", "0 s". */
function span(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes === 0 ? `${rest} s` : rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
}

const gradesLine = (times: GradeTimes) => `excellent ${span(times.excellent)}, good ${span(times.good)}, poor ${span(times.poor)}, lost ${span(times.lost)}, not known ${span(times.unknown)}`;

function RecordLines({ record }: { record: ServerRecord }) {
  return (
    <>
      <p className="mt-1">Host&apos;s connection: {gradesLine(record.host)}.</p>
      <p className="mt-1">Customer&apos;s connection: {gradesLine(record.customer)}.</p>
      <p className="mt-1">
        Both known at the same time for {span(record.bothKnownSeconds)} of {span(record.callSeconds)}. The host&apos;s was poor or lost while the customer&apos;s was good or excellent
        for <strong data-host-bad-seconds={record.hostBadCustomerFineSeconds}>{span(record.hostBadCustomerFineSeconds)}</strong>.
      </p>
    </>
  );
}

/**
 * The founder's page for the hidden member (plans/77-bad-connection-refund.md, part 1): its switch, and the
 * record it saved for the latest calls. Nobody else sees this record. Nothing is decided by it yet: that is part 2.
 */
export default async function ConnectionRecordPage(props: PageProps<"/admin/connection">) {
  await requireAdmin();
  const notice = readNotice("/admin/connection", await props.searchParams);
  const recorded = await latestRecordedCalls(SHOWN);
  const byItself = await latestAutoAnswers(SHOWN);

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">Connection record</h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <h2 className="mt-10 text-lg font-semibold">Refund requests the app answered by itself</h2>
      {byItself.length === 0 ? (
        <p className="mt-2 text-sm">None yet.</p>
      ) : (
        <ul className="mt-2 space-y-4 text-sm" data-answered-by-itself>
          {byItself.map(({ callId, decidedAt, saved }) => (
            <li key={callId} className="rounded border border-neutral-400 p-4">
              <p className="font-medium">
                {decidedAt ? <LocalTime iso={decidedAt.toISOString()} /> : null}{" "}
                <Link href={`/calls/${callId}/results`} className="font-normal underline underline-offset-2">
                  The call
                </Link>
              </p>
              <p className="mt-1">Nothing is charged. {autoFacts(saved)}</p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold">The latest calls with a record</h2>
      {recorded.length === 0 ? (
        <p className="mt-2 text-sm">No call has a record yet.</p>
      ) : (
        <ul className="mt-2 space-y-4 text-sm">
          {recorded.map(({ call, record }) => (
            <li key={call.id} className="rounded border border-neutral-400 p-4" data-recorded-call={call.id}>
              <p className="font-medium">
                <LocalTime iso={call.startsAt.toISOString()} />{" "}
                <Link href={`/calls/${call.id}/results`} className="font-normal underline underline-offset-2">
                  The call
                </Link>
              </p>
              <RecordLines record={record} />
            </li>
          ))}
        </ul>
      )}
    </AdminFrame>
  );
}
