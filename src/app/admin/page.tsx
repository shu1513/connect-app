import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { OldZoneDataBox } from "@/components/old-zone-data-box";
import { leftToStaff, waitingPayments } from "@/lib/admin/money-lists";
import { toDoRows } from "@/lib/admin/to-do";
import { disputesForFounder } from "@/lib/disputes/record";
import { keptRecords } from "@/lib/kept-for-case";
import { membershipsToLookAt } from "@/lib/membership/health";
import { textPostsWaiting } from "@/lib/posts/text";
import { photosForAdmin } from "@/lib/profiles/photo";
import { unansweredRequests } from "@/lib/refunds/requests";
import { openReports } from "@/lib/safety/reports";
import { requireAdmin } from "@/lib/session";
import { AdminFrame } from "./admin-frame";

export const metadata: Metadata = { title: "To do" };
export const dynamic = "force-dynamic";

/**
 * The first admin page (plans/178-admin-for-a-support-team.md, part 2): only what waits for a person, one row per
 * kind with its count, each a link to the page that holds the list. A row with nothing is not drawn
 * (src/lib/admin/to-do.ts). The lists that stood here are on "Payments" and "Memberships".
 */
export default async function AdminToDoPage() {
  const admin = await requireAdmin();
  const [waiting, requests, reports, posts, bank, members, photos, kept] = await Promise.all([
    waitingPayments(),
    unansweredRequests(),
    openReports(),
    textPostsWaiting(),
    disputesForFounder(0),
    membershipsToLookAt(new Date()),
    photosForAdmin(),
    keptRecords(),
  ]);
  const rows = toDoRows({
    // A call with more time added has two payments: it is one call to decide.
    calls: new Set(waiting.map(({ call }) => call.id)).size,
    firstBy: waiting.reduce<Date | null>((first, { decideBy }) => (!first || decideBy < first ? decideBy : first), null),
    requests: requests.length,
    reports: reports.length,
    urgentReports: reports.filter(({ report }) => report.urgent).length,
    posts: posts.length,
    // Only the disputes a person has to answer: the app answers the others by itself.
    // (A bank dispute is a master's to answer, plans/178 part 3: a support person has no row for it.)
    disputes: admin.role === "master" ? bank.open.filter((dispute) => leftToStaff(dispute) !== null).length : 0,
    memberships: members.withProblem.length + members.disputed.length + members.payBacks.length,
    // A photo that was removed and reported, with no report made yet.
    photos: photos.filter((photo) => photo.lockedAt && !photo.reportMadeAt).length,
    kept: kept.length,
  });

  return (
    <AdminFrame>
      <h1 className="text-2xl font-semibold">To do</h1>
      <OldZoneDataBox />
      {rows.length === 0 ? (
        <p className="mt-4 text-sm" data-to-do="nothing">
          Nothing to do
        </p>
      ) : (
        <ul className="mt-4 max-w-xl divide-y divide-neutral-300/60 text-sm" data-to-do="rows">
          {rows.map((row) => (
            <li key={row.key}>
              <Link href={row.href} className="flex min-h-11 items-center gap-4 py-2" data-to-do-row={row.key} data-count={row.count}>
                <span className="flex-1 underline underline-offset-2">{row.label}</span>
                <span className="w-10 text-right font-semibold tabular-nums">{row.count}</span>
                <span className="w-44 opacity-70">
                  {row.firstBy ? (
                    <>
                      first by <LocalTime iso={row.firstBy.toISOString()} />
                    </>
                  ) : (
                    row.note
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminFrame>
  );
}
