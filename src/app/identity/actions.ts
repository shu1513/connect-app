"use server";

import { redirect } from "next/navigation";
import { acceptIdentityNotice, AgreementError, readShown } from "@/legal/accept";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { publicAppUrl } from "@/lib/payments/hosts";
import { pathBeforeCheck } from "@/lib/safe-next";
import { IdentityError, IdentityHeld, startIdentityCheck } from "@/lib/safety/identity";
import { requireActiveUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * Sends the person to Stripe's identity pages. The page to go back to afterwards travels along, checked at every step.
 * Pressed on the page "Verify who I am", and in the box where a customer asks a host for a call
 * (src/components/confirm-id-box.tsx; plans/200-confirm-id-where-you-book.md, decision 3). Whatever keeps a check
 * from being started is said on the page "Verify who I am".
 *
 * Pressing the button is the person's agreement to the Identity Check Notice linked under it (plans/46,
 * decision 9; plans/176-two-steps-to-start.md, part 4: no box is ticked any more). That is written down first, in
 * the version the page carried; only then is Stripe asked for a check. A page that carried an older version of the
 * notice is shown again.
 *
 * What a refused start has to say travels to the page in its address, already in the reader's language
 * (plans/171, piece 3g).
 */
export async function startIdentity(formData: FormData) {
  // A paused account starts no check, as in the phone app: the page sends a paused person away, and a page left open must not get past that.
  const user = await requireActiveUser();
  const next = pathBeforeCheck(formData.get("next"));
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";
  // A form that names whose it is (the box where a customer asks for a call) does nothing for anyone else: a tab
  // left open after another account signed in must not agree to the notice, or start a check, for that account.
  const owner = formData.get("owner");
  if (typeof owner === "string" && owner !== user.id) redirect(next ?? "/identity");
  let url: string;
  try {
    const noticeVersion = await acceptIdentityNotice({ userId: user.id, shown: readShown(formData.get("shown")), now: new Date() });
    url = await startIdentityCheck(user, `${publicAppUrl()}/identity/return${carry}`, noticeVersion);
  } catch (error) {
    // Nothing to say (plans/200, rule 2): Stripe is looking at a check of theirs, and the waiting screen shows that;
    // or it will not check them because of their age, and the page says so; or the account was paused by what the
    // look at Stripe found, and its own page says why.
    if (error instanceof IdentityHeld) redirect(error.why === "paused" ? "/paused" : error.why === "checking" ? `/identity/wait${carry}` : `/identity${carry}`);
    const known = error instanceof IdentityError || error instanceof AgreementError;
    const language = await viewerLanguage();
    const message = known ? refusalSaid(error, language) : words(language, "id-check").notStarted;
    if (!known) console.error("[identity] could not start", error);
    redirect(withNotice(`/identity${carry}`, message));
  }
  redirect(url);
}
