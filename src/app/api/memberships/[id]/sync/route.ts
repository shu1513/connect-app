import { viewerLanguage } from "@/lib/language";
import { maySeePayment } from "@/lib/membership/access";
import { syncMonth } from "@/lib/membership/charge";
import { getUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * Asks Stripe for the real state of a membership month's payment and records it. The card form
 * calls this after Stripe answered in the page, and again when the member comes back from their
 * bank's own approval page or reloads. Nothing the browser says is believed: not what the form
 * thinks happened, and nothing in the address the bank sent the member back to.
 *
 * For the member of that month, always, also after the payment step has closed: someone coming
 * back after the helper finished the payment must still be told what became of it.
 *
 * What it refuses with is shown on the page that asked: in the language of that page (plans/171, part 4, piece
 * 4b). "Please sign in." is the sentence the phone apps' door says for the same thing (the area "door"); the other
 * two stand among what a membership refuses with (the area "membership-refusals").
 */
export async function POST(request: Request, ctx: RouteContext<"/api/memberships/[id]/sync">) {
  const user = await getUser();
  const language = await viewerLanguage();
  if (!user) return Response.json({ error: words(language, "door").not_signed_in }, { status: 401 });
  const no = words(language, "membership-refusals");

  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { month?: unknown } | null;
  const month = await maySeePayment(user.id, typeof body?.month === "string" ? body.month : "");
  // Someone else's month, one of another membership and one that does not exist all look the same.
  if (!month || month.membershipId !== id.toLowerCase()) return Response.json({ error: no.notFound }, { status: 404 });

  try {
    const after = await syncMonth(month.id, new Date());
    return Response.json({ status: after.status, ended: Boolean(after.endedHow), needsAction: after.needsAction });
  } catch (error) {
    console.error("[membership] could not check a month's payment", error);
    return Response.json({ error: no.couldNotCheck }, { status: 502 });
  }
}
