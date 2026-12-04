import { waitingEarningsList } from "@/lib/payments/waiting-earnings";
import { waitingEarningsCsv } from "@/lib/payments/waiting-earnings-rules";
import { requireAdmin } from "@/lib/session";

/**
 * The founder's list of earnings that still wait for their host, as a file for a spreadsheet
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 12): the same lines as the page /admin/waiting-earnings.
 * Only for the founder.
 */
export async function GET() {
  await requireAdmin();
  const now = new Date();
  return new Response(waitingEarningsCsv(await waitingEarningsList(now), now), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="connect-waiting-earnings-${now.toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" },
  });
}
