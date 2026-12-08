"use server";

import { eq } from "drizzle-orm";
import { RULES } from "@/lib/terms";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { endBookingsOfSuspendedHost } from "@/lib/booking/moderation";
import { momentIn } from "@/lib/booking/calendar";
import { takeCallsAgain } from "@/lib/missed-calls/missed-calls";
import { MISSED_CALLS_WORDS } from "@/lib/missed-calls/words";
import { withNotice } from "@/lib/notice";
import { closeAccount, reopenAccount } from "@/lib/profiles/closing";
import { lockPhotoAsFounder, recordPhotoReportMade, removePhotoAsFounder } from "@/lib/profiles/photo";
import { ContributionError, readSum } from "@/lib/contributions/rules";
import { formatMoney } from "@/lib/payments/access";
import { MAX_PRICE_PER_15_CENTS } from "@/lib/payments/pricing";
import { confirmSocialName, decideProfile, ProfileError, rejectSocialName, setTopPrice, takeAccountOff } from "@/lib/profiles/profiles";
import { recordAdminAction } from "@/lib/safety/audit";
import { moveIdClaim } from "@/lib/safety/id-claims";
import { identityState, setIdentityAside } from "@/lib/safety/identity";
import { requireAdmin } from "@/lib/session";

function back(text: string): never {
  redirect(withNotice("/admin/people", text));
}

function problem(error: unknown): string {
  if (error instanceof ProfileError) return error.message;
  console.error("[admin] action failed", error);
  return "Something went wrong. Nothing was changed. Please try again.";
}

/** Approve or suspend a host profile, for the rare case (a page goes live by itself). The server still takes "declined", which no page offers any more. */
export async function decideProfileAction(formData: FormData) {
  const admin = await requireAdmin();
  const decision = String(formData.get("decision") ?? "");
  let notice: string;
  try {
    if (decision !== "approved" && decision !== "declined" && decision !== "suspended") throw new ProfileError("Unknown decision.");
    await decideProfile({
      userId: String(formData.get("userId") ?? ""),
      decision,
      by: admin.id,
      // The rule and the facts, for "declined" and "suspended": the host is told them (plans/46, decision 11).
      reason: decision === "approved" ? undefined : { ruleKey: String(formData.get("ruleKey") ?? ""), note: String(formData.get("reasonNote") ?? "") },
      // What the founder had on screen when deciding. The passed identity check goes along as the page showed it,
      // also when it showed none, and also when the form does not say (a page from before the field): an approval
      // then needs a fresh look at the page.
      seen: { displayName: String(formData.get("seenName") ?? ""), about: String(formData.get("seenAbout") ?? ""), identityCheckId: String(formData.get("seenIdentity") ?? "") },
    });
    await recordAdminAction({ adminId: admin.id, action: `profile ${decision}`, targetUserId: String(formData.get("userId") ?? "") });
    notice = { approved: "The profile is approved and public.", declined: "The profile was declined.", suspended: "The profile is suspended and no longer public." }[decision];
    if (decision === "suspended") notice += await endBookingsWords(String(formData.get("userId") ?? ""));
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** The profile is suspended from here on. What happens to its bookings is reported separately. */
async function endBookingsWords(userId: string): Promise<string> {
  try {
    const failed = await endBookingsOfSuspendedHost(userId, new Date());
    return failed === 0
      ? " Their waiting requests have ended and their future calls were cancelled at no charge."
      : ` ${failed} of their future calls could not be cancelled automatically. Please cancel those by hand.`;
  } catch (error) {
    console.error("[admin] could not end the bookings of a suspended host", error);
    return " But their waiting requests and future calls could not be ended automatically. Please check them and end them by hand.";
  }
}

/**
 * "Take this account off this profile" (plans/62-stand-in-hosts.md, part 2, decision 21). Behind a tick box: the
 * account's line is deleted, and a page whose last confirmed account it was is hidden.
 */
export async function takeAccountOffAction(formData: FormData) {
  const admin = await requireAdmin();
  if (formData.get("sure") !== "on") back("Tick the box to take an account off a profile. Nothing was changed.");
  let notice: string;
  try {
    // The name staff were looking at goes along: a host who has connected another account on the same line since keeps it.
    const { account, hidden } = await takeAccountOff({ id: String(formData.get("id") ?? ""), nameKey: String(formData.get("nameKey") ?? ""), by: admin.id });
    // (No person approves a page any more, plans/62-stand-in-hosts.md, decision 27: whoever still holds that account could confirm it again.)
    notice = `${account} was taken off the profile, and the host was emailed.${hidden ? " The page has no automatically confirmed account left, so it is hidden. It goes live again by itself as soon as an Instagram, YouTube or TikTok account is confirmed automatically: if it must stay down, suspend the page now." : ""}`;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * "This ID belongs to this person: move it to them" (plans/86-one-id-one-account.md, decision 13), for the rare
 * wrong match: a check was refused because its ID is linked to another account, and staff found that the ID is
 * the refused person's own. Behind a tick box. It suspends nothing; for a host who used someone else's ID, staff
 * press "The ID check was done by someone else" on her line first.
 */
export async function idMoveAction(formData: FormData) {
  const admin = await requireAdmin();
  if (formData.get("sure") !== "on") back("Tick the box to move an ID. Nothing was changed.");
  let notice: string;
  try {
    // The holder the page showed goes with the press: if the ID has changed hands since, nothing is done.
    notice = await moveIdClaim({ refusedCheckId: String(formData.get("checkId") ?? ""), adminId: admin.id, holderId: String(formData.get("holderId") ?? "") || null });
  } catch (error) {
    // Never the error itself: a database error carries the statement's values, and here one of them is the ID's mark.
    console.error(`[admin] moving an ID failed (${error instanceof Error ? error.name : "unknown error"})`);
    notice = "Something went wrong. Nothing was changed. Please try again.";
  }
  back(notice);
}

/** What the host is told when her identity check is set aside: the rule is "No pretending to be someone else". */
const CHECK_BY_SOMEONE_ELSE = "The identity check for this page was done by someone other than the person customers see on its calls. That person must pass the identity check themselves before the page can be shown again.";

/**
 * "The ID check was done by someone else" (plans/62-stand-in-hosts.md, part 2, decision 22). Behind a tick box. The
 * page is suspended first, with the step that exists, so it is hidden whatever becomes of the rest; then the passed
 * check is set aside, so the check can be taken again. When the person customers see has passed it, staff approve
 * the page by hand. If it stops half way, the same button is pressed again: a page that is suspended already stays
 * so. The check is set aside last, after her requests and calls are ended, because the button is only there, and
 * only works, while the check still counts as passed.
 *
 * The form names the passed check staff were looking at. If that is no longer the person's passed check (another
 * admin set it aside, and perhaps the person customers see has passed since), nothing at all is done: a page left
 * open must not suspend her page or set her own check aside.
 */
export async function identityAsideAction(formData: FormData) {
  const admin = await requireAdmin();
  if (formData.get("sure") !== "on") back("Tick the box to set an identity check aside. Nothing was changed.");
  const userId = String(formData.get("userId") ?? "");
  const checkId = String(formData.get("seenIdentity") ?? "");
  let notice: string;
  try {
    const now = await identityState(userId);
    if (!now.passed || now.checkId !== checkId) throw new ProfileError("The identity result changed while you were looking at it. Nothing was changed. Reload the page and check it again.");
    // A page that is suspended already stays as it is: no second email goes out, and the reason the host was told
    // stays the earlier one. Staff are told that, so that they write to the host themselves.
    const [before] = await db.select({ status: schema.hostProfiles.status }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, userId));
    const told = before?.status === "suspended" ? "The page was suspended already, so the host was not emailed again: write to them that the identity check must be taken again." : "The host was emailed the reason.";
    await decideProfile({ userId, decision: "suspended", by: admin.id, reason: { ruleKey: "impersonation", note: CHECK_BY_SOMEONE_ELSE } });
    await recordAdminAction({ adminId: admin.id, action: "profile suspended", targetUserId: userId });
    const bookings = await endBookingsWords(userId);
    const aside = await setIdentityAside({ userId, adminId: admin.id, checkId });
    // Someone who started a second check while the first was still being looked at can have passed twice.
    const another = aside > 0 && (await identityState(userId)).passed;
    notice =
      (aside === 0
        ? `The profile is suspended. ${told} But the identity check was not set aside: it changed meanwhile. Reload the page and look again.`
        : another
          ? `The identity check is set aside and the profile is suspended. ${told} This person has another passed check, so the check cannot be taken again yet: reload the page, look at the name on it, and press the button again if it is not the person customers see.`
          : `The identity check is set aside and the profile is suspended. ${told} The check can be taken again; approve the page once the person customers see has passed it.`) + bookings;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * The founder gives one host a higher top price than everyone's, changes it, or takes it away (plans/48).
 * Taking it away has a button of its own, so an empty field pressed by mistake lowers nobody's price.
 * The step itself writes the founder's record and the host's email.
 */
export async function setTopPriceAction(formData: FormData) {
  const admin = await requireAdmin();
  const typed = String(formData.get("topPrice") ?? "").trim();
  let notice: string;
  try {
    const userId = String(formData.get("userId") ?? "");
    if (!userId) throw new ProfileError("Choose a host first. Nothing was changed.");
    const takeAway = formData.get("takeAway") === "1";
    if (!takeAway && typed === "") throw new ProfileError(`Type the top price first. To take a host's higher top price away, press "Put back to ${formatMoney(MAX_PRICE_PER_15_CENTS)}". Nothing was changed.`);
    // "Put back" uses nothing of what stands in the field. Otherwise the amount is read by the app's one strict reader of
    // dollars and cents ("2000", "$2,000", "1500.50"); anything else ("20,00", "2e3", "abc") is refused, never guessed.
    let topPricePer15Cents: number | null = null;
    if (!takeAway) {
      try {
        topPricePer15Cents = readSum(typed);
      } catch (error) {
        if (!(error instanceof ContributionError)) throw error;
        throw new ProfileError("Type the top price in dollars, for example 2000 or 1500.50. Nothing was changed.");
      }
    }
    const done = await setTopPrice({ userId, topPricePer15Cents, by: admin.id });
    notice =
      (done.topPricePer15Cents === MAX_PRICE_PER_15_CENTS
        ? `${done.displayName} is back to the top price of every host, ${formatMoney(MAX_PRICE_PER_15_CENTS)} per 15 minutes.`
        : `${done.displayName} can now charge up to ${formatMoney(done.topPricePer15Cents)} per 15 minutes.`) +
      (done.priceLoweredFrom === null
        ? ""
        : ` Their price was ${formatMoney(done.priceLoweredFrom)}, so it came down to ${formatMoney(done.topPricePer15Cents)}${done.told ? ", and they were told by email" : ". No email was sent, because their account is closed"}. Requests and calls already made keep their price.`);
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** The founder has looked at the account's bio and found (or not found) the code. */
export async function decideSocialAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ProfileError("Request not found.");
    if (formData.get("found") === "yes") {
      await confirmSocialName({ id, nameKey: String(formData.get("nameKey") ?? ""), code: String(formData.get("code") ?? ""), by: admin.id });
      await recordAdminAction({ adminId: admin.id, action: "social account confirmed", targetId: id, detail: String(formData.get("nameKey") ?? "") });
      // (An account a person confirms is an extra: it never makes a page go live, plans/62-stand-in-hosts.md, decision 25.)
      notice = "The account is confirmed. It is shown on the host's page whenever that page is public.";
    } else {
      await rejectSocialName({ id, nameKey: String(formData.get("nameKey") ?? ""), code: String(formData.get("code") ?? "") });
      notice = "Not confirmed. The host can try again.";
    }
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** The founder removes a host's photo. The host can choose one again. */
export async function removePhotoAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The photo is removed. The host's page shows the letter again.";
  try {
    await removePhotoAsFounder({ adminId: admin.id, photoId: String(formData.get("photoId") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** "Remove and report" for a host's photo. Behind a tick box, because it cannot be undone. */
export async function lockPhotoAction(formData: FormData) {
  const admin = await requireAdmin();
  if (formData.get("sure") !== "on") back("Tick the box to remove and report a photo. Nothing was changed.");
  let notice = "The photo is removed and kept for the report. The host can choose no other photo. Now make the report, then write down below when you made it.";
  try {
    await lockPhotoAsFounder({ adminId: admin.id, photoId: String(formData.get("photoId") ?? ""), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** "I have made the report" for a host's photo, with the day and time it was really made, typed in the founder's own time zone. */
export async function photoReportMadeAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The time of the report is written down.";
  try {
    const madeAt = momentIn(admin.timeZone ?? "UTC", String(formData.get("madeAt") ?? ""));
    await recordPhotoReportMade({ adminId: admin.id, photoId: String(formData.get("photoId") ?? ""), madeAt: madeAt ?? new Date(Number.NaN), now: new Date() });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** The choice "at the person's own request" in the two forms that close an account (beside the rules). */
const OWN_REQUEST = "own_request";

export async function closeAccountAction(formData: FormData) {
  const admin = await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  let notice: string;
  try {
    const [person] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
    if (!person) throw new ProfileError("No account has that email address.");
    // The rule and the facts: the person is told them by email (plans/46, decision 11).
    const ruleKey = String(formData.get("ruleKey") ?? "");
    const rule = RULES.find((r) => r.key === ruleKey);
    const note = String(formData.get("reasonNote") ?? "").trim();
    if (note.length > 500) throw new ProfileError("Please keep the reason under 500 characters.");
    // Closing at the person's own wish names no rule: nobody did anything wrong.
    const asked = ruleKey === OWN_REQUEST;
    if (!asked && (!rule || !note)) throw new ProfileError("Choose the rule, and say in a sentence what happened. The person is told this reason.");
    const reason = asked ? `You asked us to close your account.${note ? ` ${note}` : ""}` : `${rule!.title}. ${note}`;
    const { callsNotEnded } = await closeAccount({ userId: person.id, by: admin.id, reason });
    await recordAdminAction({ adminId: admin.id, action: "account closed", targetUserId: person.id, detail: reason });
    notice =
      callsNotEnded === 0
        ? "The account is closed. It is logged out everywhere and cannot log in. Its calls that had not started were cancelled at no charge."
        : `The account is closed and cannot log in, but ${callsNotEnded > 0 ? `${callsNotEnded} of its calls` : "its requests and calls"} could not be ended automatically. Please check that person's requests and calls and end them by hand.`;
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

export async function reopenAccountAction(formData: FormData) {
  const admin = await requireAdmin();
  try {
    await reopenAccount(String(formData.get("userId") ?? ""));
  } catch (error) {
    // An account its owner deleted is not opened again (plans/45-phone-apps/19).
    back(problem(error));
  }
  await recordAdminAction({ adminId: admin.id, action: "account reopened", targetUserId: String(formData.get("userId") ?? "") });
  back("The account is open again. If it had a host profile, that stays suspended until you approve it.");
}

/** Lets a host take calls again after a pause for missed calls (plans/99). The second pause in a row can only be lifted here. */
export async function takeCallsAgainAsAdminAction(formData: FormData) {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  let membersTold = 0;
  let lifted = false;
  try {
    ({ membersTold, lifted } = await takeCallsAgain({ hostId: userId, by: "admin", now: new Date() }));
  } catch (error) {
    back(problem(error));
  }
  // Nothing is written down as done when nothing was: she had lifted it herself meanwhile, or the form was sent twice.
  if (!lifted) back(MISSED_CALLS_WORDS.adminNothing);
  await recordAdminAction({ adminId: admin.id, action: "host takes calls again", targetUserId: userId, detail: "A pause for missed calls was lifted by an admin." });
  back(MISSED_CALLS_WORDS.adminLifted(membersTold > 0));
}
