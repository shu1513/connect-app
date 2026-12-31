"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { Language } from "@/lib/home/languages";
import { viewerLanguage } from "@/lib/language";
import { membershipFor } from "@/lib/membership/access";
import { payNow } from "@/lib/membership/charge";
import { declineInvitation, join, resume } from "@/lib/membership/join";
import { payCurrentMonth } from "@/lib/membership/member-steps";
import { MembershipError } from "@/lib/membership/rules";
import { withNotice } from "@/lib/notice";
import { handleShapeProblem, tidyHandle } from "@/lib/profiles/handles";
import { getUser, requireActiveUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/**
 * "Join", "Resume" and "Continue to the card step". These, and "Pay now", are the only things that
 * may start a month's payment; opening or reloading a page never does. Every action asks the
 * library, which checks again who is asking: a form is never trusted because the page that drew it
 * was allowed.
 *
 * What an action answers is said in the reader's language (plans/171, part 4, piece 4b2): a refusal from the
 * sentence it carries, anything else from the area "membership".
 */

function problem(error: unknown, language: Language): string {
  if (error instanceof MembershipError) return refusalSaid(error, language);
  console.error("[membership] a member's action failed", error);
  return words(language, "membership").wrongNothingCharged;
}

/** The page of a host's membership. The handle comes from a form, so it is tidied before it becomes part of an address. */
function pageOf(typedHandle: unknown): string {
  const handle = tidyHandle(String(typedHandle ?? ""));
  return handleShapeProblem(handle) ? "/" : `/@${handle}/membership`;
}

/**
 * The month's one payment is made ready here, by the action, so that the page that follows only has
 * to read it. If Stripe cannot be reached now, the joining still stands: the page offers
 * "Continue to the card step" for the 30 minutes the card step has.
 */
async function makeReady(monthId: string, memberId: string): Promise<void> {
  await payNow({ monthId, memberId }).catch((error) => console.error(`[membership] could not make month ${monthId}'s payment ready yet`, error));
}

/** "Join": the invited person, with the box ticked. A second press of the same form joins once (the request id was made when the page was drawn). */
export async function joinAction(formData: FormData) {
  const user = await requireActiveUser();
  const page = pageOf(formData.get("handle"));
  const inviteId = String(formData.get("invite") ?? "");
  let to: string;
  try {
    const started = await join({ customerId: user.id, inviteId, requestId: String(formData.get("request") ?? ""), agreed: formData.get("agreed") === "on", wordingVersion: String(formData.get("wording") ?? ""), now: new Date() });
    await makeReady(started.monthId, user.id);
    to = page;
  } catch (error) {
    to = withNotice(`${page}?invite=${encodeURIComponent(inviteId)}`, problem(error, await viewerLanguage()));
  }
  redirect(to);
}

/** "Resume membership": like joining, without an invitation, on the host's membership as the page showed it. */
export async function resumeAction(formData: FormData) {
  const user = await requireActiveUser();
  const page = pageOf(formData.get("handle"));
  let to: string;
  try {
    const started = await resume({
      customerId: user.id,
      membershipId: String(formData.get("membership") ?? ""),
      requestId: String(formData.get("request") ?? ""),
      agreed: formData.get("agreed") === "on",
      offerVersion: Number(formData.get("offerVersion")),
      wordingVersion: String(formData.get("wording") ?? ""),
      // The terms the page showed beside the box: always sent, and always checked (plans/55).
      shown: { pricePer15Cents: Number(formData.get("shownPrice")), includedMinutes: Number(formData.get("shownMinutes")) },
      now: new Date(),
    });
    await makeReady(started.monthId, user.id);
    to = page;
  } catch (error) {
    to = withNotice(page, problem(error, await viewerLanguage()));
  }
  redirect(to);
}

/**
 * "Continue to the card step" and "Pay now": makes the current month's payment ready to be paid by
 * hand, for its member only, and goes back to the page that asked (the joining page, or the page
 * for a failed payment).
 */
export async function payNowAction(formData: FormData) {
  const user = await requireActiveUser();
  const found = await membershipFor(user.id, String(formData.get("membership") ?? ""));
  if (!found) redirect("/account");
  const { membership } = found;
  let back = `/memberships/${membership.id}/pay`;
  if (formData.get("from") === "join") {
    const [profile] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, membership.hostId));
    back = profile ? `/@${profile.handle}/membership` : `/memberships/${membership.id}`;
  }
  let to = back;
  try {
    // The payment the page showed is the one that is made ready, never a later month's the member has not seen
    // (src/lib/membership/member-steps.ts, which the phone app's address calls too).
    const ready = await payCurrentMonth({ membership, memberId: user.id, shownMonthId: String(formData.get("month") ?? "") });
    if (!ready) to = withNotice(back, words(await viewerLanguage(), "membership").nothingToPayNow);
  } catch (error) {
    to = withNotice(back, problem(error, await viewerLanguage()));
  }
  redirect(to);
}

/**
 * "Decline" (plans/195-invite-with-a-message.md): the invited person ends an invitation that is theirs. Whose it is,
 * and that it is still the open one, is decided in `declineInvitation`. One that is already over has nothing left
 * to end, and nothing is said about it. Also for someone whose account is paused: saying no starts nothing.
 */
async function decline(invite: unknown): Promise<void> {
  const user = await getUser();
  if (!user) return;
  try {
    await declineInvitation({ customerId: user.id, inviteId: String(invite ?? ""), now: new Date() });
  } catch (error) {
    if (!(error instanceof MembershipError)) console.error("[membership] could not decline an invitation", error);
  }
}

/** From the box that shows an invitation once: it closes itself and reads the page under it again. */
export async function declineInvitationAction(inviteId: string): Promise<void> {
  await decline(inviteId);
}

/** From the invitation as the host's own page draws it: back to that page, which no longer has it. From the row on Home, which names no host: back to Home. */
export async function declineOnPageAction(formData: FormData) {
  await decline(formData.get("invite"));
  const handle = tidyHandle(String(formData.get("handle") ?? ""));
  redirect(handleShapeProblem(handle) ? "/" : `/@${handle}`);
}
