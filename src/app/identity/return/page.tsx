import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { withNotice } from "@/lib/notice";
import { returnPath } from "@/lib/safe-next";
import { refreshIdentity } from "@/lib/safety/identity";
import { requireUser } from "@/lib/session";

/** Where Stripe sends people back. Coming back proves nothing; we ask Stripe. */
export default async function IdentityReturnPage(props: PageProps<"/identity/return">) {
  const next = returnPath((await props.searchParams).next);
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";
  // Someone who arrives logged out (the check can be finished on another device) logs in and lands here again.
  const user = await requireUser(`/identity/return${carry}`);
  let notice: string;
  let pausedNow = false;
  try {
    const state = await refreshIdentity(user.id);
    // A result of "under 18" pauses the account, here or a moment ago by the helper. Read now, not from before the
    // look at Stripe: a paused person is shown the page that says why, whatever the notice below would be.
    const [row] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, user.id));
    pausedNow = Boolean(row?.pausedAt);
    notice = state.passed
      ? "Thank you. Your identity is confirmed."
      : state.pending
        ? "Thank you. Stripe is still checking; this usually takes a minute or two. Reload this page in a moment."
        : // Refused for its ID (plans/86): the ID page says why, in its own box, so nothing is said twice here.
          state.refused
          ? ""
          : "The check did not go through. You can try again.";
  } catch (error) {
    // Never the error itself: nothing Stripe answered about a check may reach a log (plans/86).
    console.error(`[identity] could not read the result (${error instanceof Error ? error.name : "unknown error"})`);
    notice = "We could not read the result from Stripe just now. Please reload this page in a minute.";
  }
  if (pausedNow) redirect("/paused");
  redirect(notice ? withNotice(`/identity${carry}`, notice) : `/identity${carry}`);
}
