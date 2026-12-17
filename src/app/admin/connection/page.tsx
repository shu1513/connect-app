import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { SitePage } from "@/components/site-page";
import { readNotice } from "@/lib/notice";
import type { ServerRecord } from "@/lib/quality-member/record";
import { latestAutoAnswers } from "@/lib/quality-member/auto-answer";
import { BAD_MIN_SECONDS } from "@/lib/quality-member/decide";
import { latestRecordedCalls } from "@/lib/quality-member/save";
import { autoFacts } from "@/lib/quality-member/words";
import { memberSecretSet, qualityMemberSwitch } from "@/lib/quality-member/switch";
import type { GradeTimes } from "@/lib/quality/summary";
import { requireAdmin } from "@/lib/session";
import { qualityMemberSwitchAction } from "./actions";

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
  const position = await qualityMemberSwitch();
  const recorded = await latestRecordedCalls(SHOWN);
  const byItself = await latestAutoAnswers(SHOWN);
  const button = "rounded border border-neutral-500 px-4 py-2 font-medium";

  return (
    <SitePage className="mx-auto w-full max-w-3xl px-4 py-10">
      <p className="text-sm">
        <Link href="/admin" className="inline-flex min-h-11 items-center underline underline-offset-2">
          ← Admin
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold">Connection record</h1>
      <p className="mt-2 text-sm opacity-80">
        A small program of ours can join each call as a hidden member. The video service then tells our server, every few seconds, how good the host&apos;s
        connection is and how good the customer&apos;s is. Nothing passes through anybody&apos;s phone, so neither of them can change it. The two people do not see
        it, and it is set up so that no sound and no picture of the call is sent to it.
      </p>
      {notice && (
        <p role="status" className="mt-4 rounded border border-neutral-400 p-3 text-sm">
          {notice}
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold">The switch</h2>
      <p className="mt-1 text-sm opacity-70">
        Off: the hidden member joins no call, and the app is as it was without it. Record only: it joins calls and the grades are saved for 60 days; nothing is
        refunded by them, and hosts still decide every refund request. On: as &quot;Record only&quot;, and when a customer asks for a refund because of the
        connection, the app answers &quot;charge nothing&quot; by itself if the record is clear: the host&apos;s connection was poor or lost, while the
        customer&apos;s own was fine, for at least a quarter of their time together and never less than {BAD_MIN_SECONDS / 60} minutes, with both grades known
        for nine tenths of that time. In every other case the host decides, as today. Both people are told at once, with the record. Nothing is said about it on the call&apos;s page (the founder took the line out on 16 December 2026); the Privacy Policy and the Terms of Service say it. The switch starts on &quot;On&quot; (the founder&apos;s decision of 3 December 2026). Before real
        calls: the new Privacy Policy, Terms of Service, Host Agreement and Payment Terms must be in force and the lawyer must have answered (docs/for-the-lawyer.md,
        section 42), and the hidden member&apos;s program must be running. While the program does not run, no new grades are saved, and a call without a clear record goes to
        the host. Grades that were saved before still count.
      </p>
      {!memberSecretSet() && (
        <p className="mt-2 text-sm" data-secret-missing>
          The program&apos;s secret (QUALITY_MEMBER_SECRET) is not set on this server, so the program cannot ask which calls to join. Until it is set,
          no new grades are saved, and a call without a clear record goes to the host. Grades that were saved before still count.
        </p>
      )}
      <form action={qualityMemberSwitchAction} className="mt-2 space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="position" value="off" defaultChecked={position === "off"} /> Off
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="position" value="record" defaultChecked={position === "record"} /> Record only
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="position" value="on" defaultChecked={position === "on"} /> On
        </label>
        <button type="submit" className={button}>
          Save
        </button>
      </form>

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
    </SitePage>
  );
}
