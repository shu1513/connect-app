import { waitingEarningsList } from "@/lib/payments/waiting-earnings";
import { waitingEarningsCsv } from "@/lib/payments/waiting-earnings-rules";
import { recordAdminAction } from "@/lib/safety/audit";
import { requireMaster } from "@/lib/session";
import { APP_NAME_IN_ADDRESSES } from "@/lib/home/app-name";

/**
 * The founder's list of earnings that still wait for their host, as a file for a spreadsheet
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 12): the same lines as the page /admin/waiting-earnings.
 * Only for the founder.
 */
export async function GET() {
  const master = await requireMaster();
  const now = new Date();
  // The file holds hosts' names and what they earned, so each download is written down first (plans/178, part 3).
  await recordAdminAction({ adminId: master.id, action: "earnings list downloaded" });
  return new Response(waitingEarningsCsv(await waitingEarningsList(now), now), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${APP_NAME_IN_ADDRESSES}-waiting-earnings-${now.toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" },
  });
}
