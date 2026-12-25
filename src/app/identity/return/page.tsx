import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { returnPath } from "@/lib/safe-next";
import { refreshIdentity } from "@/lib/safety/identity";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";

/**
 * Where Stripe sends people back. Coming back proves nothing; we ask Stripe.
 *
 * What it found travels to the page "Confirm who I am" in its address, already in the reader's language
 * (plans/171, piece 3g).
 */
export default async function IdentityReturnPage(props: PageProps<"/identity/return">) {
  const next = returnPath((await props.searchParams).next);
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";
  // Someone who arrives logged out (the check can be finished on another device) logs in and lands here again.
  const user = await requireUser(`/identity/return${carry}`);
  const said = words(await viewerLanguage(), "id-check");
  let notice: string;
  let pausedNow = false;
  try {
    const state = await refreshIdentity(user.id);
    // A result of "under 18" pauses the account, here or a moment ago by the helper. Read now, not from before the
    // look at Stripe: a paused person is shown the page that says why, whatever the notice below would be.
    const [row] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, user.id));
    pausedNow = Boolean(row?.pausedAt);
    notice = state.passed
      ? said.backPassed
      : state.pending
        ? said.backPending
        : // Refused for its ID (plans/86): the ID page says why, in its own box, so nothing is said twice here.
          state.refused
          ? ""
          : said.backNotThrough;
  } catch (error) {
    // Never the error itself: nothing Stripe answered about a check may reach a log (plans/86).
    console.error(`[identity] could not read the result (${error instanceof Error ? error.name : "unknown error"})`);
    notice = said.backNotRead;
  }
  if (pausedNow) redirect("/paused");
  redirect(notice ? withNotice(`/identity${carry}`, notice) : `/identity${carry}`);
}
