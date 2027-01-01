import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { IdWaiting } from "@/components/id-waiting";
import { SitePage } from "@/components/site-page";
import { viewerLanguage } from "@/lib/language";
import { pathBeforeCheck } from "@/lib/safe-next";
import { idPageState, refreshIdentity } from "@/lib/safety/identity";
import { afterCheck, withConfirmedMark } from "@/lib/safety/identity-rules";
import { idCheckTitle } from "@/lib/safety/identity-said";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: idCheckTitle(await viewerLanguage()) };
}

export const dynamic = "force-dynamic";

/**
 * The waiting screen (plans/200-confirm-id-where-you-book.md, rule 7; the founder, 31 December 2026): his two
 * lines (`ID_CHECK_WORDS.verifying`, `verifyingHow`), and nothing else. No button, no count of tries.
 *
 * Every time it is drawn the server asks Stripe how the person's check stands. While Stripe is still looking, the
 * page draws itself, and its small part in the browser asks for it again every five seconds (id-waiting.tsx). As
 * soon as Stripe has answered, the person is sent on as someone coming back from Stripe is (`afterCheck`): passed,
 * back to the page they came from; anything else, the page "Verify who I am", which says what happened.
 */
export default async function IdentityWaitPage(props: PageProps<"/identity/wait">) {
  const query = await props.searchParams;
  const next = pathBeforeCheck(query.next);
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";
  const user = await requireUser(`/identity/wait${carry}`);
  // (When Stripe cannot be asked just now, the page goes by what is written down, and asks again in five seconds.)
  const state = await refreshIdentity(user.id).catch(() => idPageState(user.id));
  // A result of "under 18" pauses the account, and this page may be the one that just read it.
  const [now] = await db.select({ pausedAt: schema.user.pausedAt }).from(schema.user).where(eq(schema.user.id, user.id));
  if (now?.pausedAt) redirect("/paused");
  const to = afterCheck(state, next !== null);
  if (to === "back_confirmed") redirect(withConfirmedMark(next!));
  if (to === "back") redirect(next!);
  if (to === "id_page") redirect(`/identity${carry}`);
  const said = words(await viewerLanguage(), "id-check");
  return (
    <SitePage className="mx-auto w-full max-w-xl px-4 py-12">
      <div role="status">
        <IdWaiting whole said={{ verifying: said.verifying, how: said.verifyingHow, long: said.verifyingLong }} />
      </div>
    </SitePage>
  );
}
