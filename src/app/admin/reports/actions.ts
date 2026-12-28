"use server";

import { isOwnReport, isOwnTextPost } from "@/lib/admin/own";
import { isOwn, OWN_REFUSAL } from "@/lib/admin/levels";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { withNotice } from "@/lib/notice";
import { errorSummary } from "@/lib/email";
import { recordAdminAction } from "@/lib/safety/audit";
import { keptMessagesFor } from "@/lib/safety/kept-messages";
import type { KeptState } from "./kept-state";
import { closeReport, comparedByEye, liftPause, pauseAccount, ReportError, warn, finishedByHand } from "@/lib/safety/reports";
import { stopSwitchesFrom } from "@/lib/safety/switch-form";
import { turnAppMemberships } from "@/lib/membership/app-switch";
import { setPageVisits, setSwitches } from "@/lib/safety/switches";
import { POST_NETWORKS } from "@/lib/posts/rules";
import { refusePost } from "@/lib/posts/sources";
import { letPostAgain, letTextPostGo, showTextPostAgain, takeDownTextPost } from "@/lib/posts/text";
import { removeIntroVideoByStaff } from "@/lib/intro/intro";
import { INTRO_WORDS } from "@/lib/intro/words";
import { requireAdmin, requireMaster } from "@/lib/session";
import { backPath } from "../back-to";
import { APP_NAME } from "@/lib/home/app-name";
import { LANGUAGES, openLanguagesFrom } from "@/lib/home/languages";

/** Back to "Reports", or to the page the form stood on when it names one (back-to.ts): a person's own page, or "Posts". */
function back(text: string, formData?: FormData): never {
  redirect(withNotice(formData ? backPath(formData, "/admin/reports") : "/admin/reports", text));
}
/** Made when the form was shown, so sending the same form twice does not warn or pause twice. */
function requestIdOf(formData: FormData): string {
  const id = String(formData.get("requestId") ?? "");
  return /^[0-9a-f-]{36}$/i.test(id) ? id : randomUUID();
}

function problem(error: unknown): string {
  if (error instanceof ReportError) return error.message;
  console.error("[admin] report action failed", error);
  return "Something went wrong. Nothing was changed. Please try again.";
}

/** Back to "Settings": every switch stands there (plans/178-admin-for-a-support-team.md, part 2). */
function backToSettings(text: string): never {
  redirect(withNotice("/admin/settings", text));
}

/** Back to "Posts". */
function backToPosts(text: string): never {
  redirect(withNotice("/admin/posts", text));
}

export async function closeReportAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The report is closed and the reporter has been told.";
  try {
    // Nobody closes a report they made, or one about them (plans/178-admin-for-a-support-team.md, part 3).
    if (await isOwnReport(admin.id, String(formData.get("reportId") ?? ""))) throw new ReportError(OWN_REFUSAL);
    await closeReport({ reportId: String(formData.get("reportId") ?? ""), adminId: admin.id, note: String(formData.get("note") ?? "").trim() });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/**
 * Staff's one button on a report "Someone else took my call" (plans/179-someone-else-took-my-call-without-staff.md,
 * decision 10): "I compared: it is her" closes it. The call's money is decided by the app, not here.
 */
export async function comparedByEyeAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The report is closed.";
  try {
    if (await isOwnReport(admin.id, String(formData.get("reportId") ?? ""))) throw new ReportError(OWN_REFUSAL);
    await comparedByEye({ reportId: String(formData.get("reportId") ?? ""), adminId: admin.id, seenNewId: String(formData.get("seenNewId") ?? ""), seenAt: String(formData.get("seenAt") ?? "") });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

/** "I finished the money": staff's word for a report whose money the app could not finish by itself (plans/179, part 1). */
export async function finishedByHandAction(formData: FormData) {
  const admin = await requireMaster();
  let notice = "Saved.";
  try {
    await finishedByHand({ reportId: String(formData.get("reportId") ?? ""), adminId: admin.id, stands: formData.get("stands") === "charged" ? "charged" : "not_charged" });
  } catch (error) {
    notice = problem(error);
  }
  back(notice);
}

export async function warnAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The warning was sent.";
  try {
    if (isOwn(admin.id, String(formData.get("userId") ?? ""))) throw new ReportError(OWN_REFUSAL);
    await warn({ adminId: admin.id, userId: String(formData.get("userId") ?? ""), ruleKey: String(formData.get("rule") ?? ""), note: String(formData.get("note") ?? "").trim(), requestId: requestIdOf(formData) });
  } catch (error) {
    notice = problem(error);
  }
  back(notice, formData);
}

export async function pauseAction(formData: FormData) {
  const admin = await requireAdmin();
  let notice = "The account is paused and the person has been told. Their waiting requests have ended and their calls that had not started were cancelled at no charge.";
  try {
    const { callsNotEnded } = await pauseAccount({ adminId: admin.id, userId: String(formData.get("userId") ?? ""), ruleKey: String(formData.get("rule") ?? ""), note: String(formData.get("note") ?? "").trim(), requestId: requestIdOf(formData) });
    if (callsNotEnded !== 0) {
      notice = `The account is paused and the person has been told, but ${callsNotEnded > 0 ? `${callsNotEnded} of its calls` : "its requests and calls"} could not be ended automatically. Please check that person's requests and calls and end them by hand.`;
    }
  } catch (error) {
    notice = problem(error);
  }
  back(notice, formData);
}

export async function liftPauseAction(formData: FormData) {
  const admin = await requireAdmin();
  if (isOwn(admin.id, String(formData.get("userId") ?? ""))) back(OWN_REFUSAL, formData);
  // The pause the page showed, by its moment: a page left open cannot lift a later pause of the same account.
  const since = new Date(String(formData.get("since") ?? ""));
  const lifted = Number.isNaN(since.getTime()) ? false : await liftPause({ adminId: admin.id, userId: String(formData.get("userId") ?? ""), since });
  back(lifted ? "The pause is lifted." : "Nothing was lifted: that pause is no longer there. This page shows how things stand now.", formData);
}

export async function switchesAction(formData: FormData) {
  const admin = await requireMaster();
  const { values, detail } = stopSwitchesFrom(formData);
  await setSwitches(values);
  await recordAdminAction({ adminId: admin.id, action: "stop switches set", detail });
  backToSettings("The switches were saved.");
}

/**
 * The founder reads the messages kept with a report (plans/49-messaging.md, decision 24). The
 * login is checked here; the look is written into the record of admin actions inside
 * `keptMessagesFor`, in the same database step, before anything is given back. If that fails,
 * nothing is given back. The words are never written to a log.
 */
export async function keptMessagesAction(_state: KeptState, formData: FormData): Promise<KeptState> {
  const admin = await requireAdmin();
  const reportId = String(formData.get("reportId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reportId)) return { error: "That report is not there.", kept: null };
  // Nobody reads what is kept with a report they made, or one about them (plans/178, part 3).
  if (await isOwnReport(admin.id, reportId)) return { error: OWN_REFUSAL, kept: null };
  try {
    const kept = await keptMessagesFor({ adminId: admin.id, reportId });
    return kept ? { error: null, kept } : { error: "Nothing is kept with that report.", kept: null };
  } catch (error) {
    console.error(`[admin] reading the kept messages of a report failed (${errorSummary(error)})`);
    return { error: "Something went wrong. Nothing was shown. Please try again.", kept: null };
  }
}

/**
 * The languages that are open (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b): a ticked
 * language is shown to whoever chose it, or whose phone or browser speaks it. Unticked, everyone reads English.
 */
export async function openLanguagesAction(formData: FormData) {
  const admin = await requireMaster();
  const open = openLanguagesFrom(formData.getAll("open").map(String).join(","));
  await setSwitches({ openLanguages: open });
  await recordAdminAction({ adminId: admin.id, action: "open languages set", detail: open.length > 0 ? open.join(", ") : "none" });
  backToSettings(open.length > 0 ? `Open besides English: ${open.map((code) => LANGUAGES.find((language) => language.code === code)?.english ?? code).join(", ")}.` : "No language is open besides English.");
}

/**
 * "Delete my account", on the website and in the apps (plans/45-phone-apps/19): one switch for both,
 * born off. While it is off nobody sees the button and the server refuses every press.
 */
export async function accountDeletionAction(formData: FormData) {
  const admin = await requireMaster();
  const on = formData.get("accountDeletion") === "on";
  await setSwitches({ accountDeletion: on });
  await recordAdminAction({ adminId: admin.id, action: "account deletion switch set", detail: on ? "on" : "off" });
  backToSettings(on ? "\"Delete my account\" is switched on, on the website and in the apps." : "\"Delete my account\" is switched off. Nobody sees the button, and a press is refused.");
}

/**
 * Counting visits to host pages (plans/72-page-visits.md, choice A): born off. While it is off nothing is counted,
 * no signal is sent, and no host sees the line. Saving again while it is on keeps the moment it was switched on.
 */
export async function pageVisitsAction(formData: FormData) {
  const admin = await requireMaster();
  const on = formData.get("pageVisits") === "on";
  await setPageVisits(on);
  await recordAdminAction({ adminId: admin.id, action: "page visits switch set", detail: on ? "on" : "off" });
  backToSettings(on ? "Visits to host pages are counted, and each host sees her numbers on her page \"Insights\"." : "Visits to host pages are not counted, and no host sees the line. The totals counted so far are kept.");
}

/**
 * The face check before a call (plans/62-stand-in-hosts.md, part 4): on from the day it was merged (the founder's
 * decision). This is staff's emergency stop: while it is off, no host is asked for a face check and nobody is kept
 * out of a call because of one.
 */
export async function faceCheckSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const on = formData.get("faceCheck") === "on";
  await setSwitches({ faceCheckOff: !on });
  await recordAdminAction({ adminId: admin.id, action: "face check switch set", detail: on ? "on" : "off" });
  backToSettings(on ? "The face check is switched on." : "The face check is switched off. No host is asked for one, and nobody is kept out of a call because of one.");
}

/**
 * Hosts' new videos as posts (plans/103-new-videos-as-posts.md, choice C14): one tick per network, all born off.
 * While a network is not ticked, nothing is read from it and none of its posts is shown anywhere. Posts already
 * kept stay kept for up to 30 days, so ticking it again brings them back.
 */
export async function postsSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const on = POST_NETWORKS.filter((network) => formData.get(`posts-${network}`) === "on");
  await setSwitches({ postsNetworks: on });
  await recordAdminAction({ adminId: admin.id, action: "posts switch set", detail: on.length > 0 ? on.join(", ") : "off" });
  backToSettings(on.length > 0 ? `Videos are shown as posts for: ${on.join(", ")}.` : "No videos are shown as posts now, and no network is read.");
}

/** "Hide" on one video post: it is taken down for everyone and never taken again. The host is not told. */
export async function hideVideoPostAction(formData: FormData) {
  const admin = await requireAdmin();
  const gone = await refusePost(String(formData.get("postId") ?? ""), admin.id);
  if (!gone) back("That post is no longer there. Nothing was changed.", formData);
  await recordAdminAction({ adminId: admin.id, action: "video post hidden", targetUserId: gone.userId, detail: `${gone.network} ${gone.itemKey}` });
  back(`That video is no longer shown on ${APP_NAME}, and it will not be taken again.`, formData);
}

/**
 * Hosts' short text posts (plans/144-text-posts-by-hosts.md, M15): one switch, born off. While it is off nobody can
 * write a post and no text post is shown anywhere. Nothing is deleted: with the switch on again, the posts are back.
 */
/** Back to the section "Hosts' text posts" of the page "Posts", with the answer shown there. */
function backToTextPosts(text: string): never {
  redirect(`${withNotice("/admin/posts", text, "#text-posts")}#text-posts`);
}

export async function textPostsSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const on = formData.get("textPosts") === "on";
  await setSwitches({ textPosts: on });
  await recordAdminAction({ adminId: admin.id, action: "text posts switch set", detail: on ? "on" : "off" });
  backToSettings(on ? "Hosts can write text posts now, and their text posts are shown." : "Hosts cannot write text posts now, and no text post is shown anywhere. Nothing was deleted.");
}

/**
 * Counting post results (plans/161-post-results.md, choice A): one switch, born on. While it is off no view, press
 * or request is counted and no host is shown a number under a post. Nothing is deleted.
 */
export async function postResultsSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const on = formData.get("postResults") === "on";
  await setSwitches({ postResults: on });
  await recordAdminAction({ adminId: admin.id, action: "post results switch set", detail: on ? "on" : "off" });
  backToSettings(on ? "Post results are counted now, and hosts see the numbers under their posts." : "Post results are not counted now, and no host sees numbers under her posts. Nothing was deleted.");
}

/**
 * "Take down" on one text post, with the few words she reads, typed in the box that asks first. The step writes its
 * own line in the record of staff actions, in the same database step. It can be undone with "Restore". The second
 * post of hers that is taken down stops her posting, and the answer says so.
 */
export async function takeDownTextPostAction(formData: FormData) {
  const admin = await requireAdmin();
  const done = await takeDownTextPost({ postId: String(formData.get("postId") ?? ""), adminId: admin.id, note: String(formData.get("note") ?? "") });
  backToTextPosts(
    done === "no_note"
      ? "Say which rule it is about first: she reads those words. Nothing was changed."
      : done === "gone"
        ? "That post is no longer there, or is taken down already. Nothing was changed."
        : done === "stopped"
          ? "That post is taken down. It is her second, so she cannot post until you press \"Let her post again\"."
          : "That post is taken down. Only she still sees it, with your words.",
  );
}

/** "Restore" on a text post that was taken down, or that three reports have hidden. Reports no longer hide it afterwards. */
export async function showTextPostAgainAction(formData: FormData) {
  const admin = await requireAdmin();
  // Nobody restores a post of their own (plans/178, part 3).
  if (await isOwnTextPost(admin.id, String(formData.get("postId") ?? ""))) backToTextPosts(OWN_REFUSAL);
  const shown = await showTextPostAgain({ postId: String(formData.get("postId") ?? ""), adminId: admin.id });
  backToTextPosts(
    shown === "posting_again"
      ? "That post is restored, and she can post again."
      : shown
        ? "That post is restored."
        : "That post could not be restored: it is no longer there, or is shown already. Nothing was changed.",
  );
}

/** "Let it go" on a post she deleted while it was reported: it is deleted for good, and counts as no strike. */
export async function letTextPostGoAction(formData: FormData) {
  const admin = await requireAdmin();
  if (await isOwnTextPost(admin.id, String(formData.get("postId") ?? ""))) backToTextPosts(OWN_REFUSAL);
  const gone = await letTextPostGo({ postId: String(formData.get("postId") ?? ""), adminId: admin.id });
  backToTextPosts(gone ? "That post is deleted for good." : "That post is no longer there, or is not one she deleted. Nothing was changed.");
}

/** "Let her post again" for a host whose posting was stopped by two posts taken down. */
export async function letPostAgainAction(formData: FormData) {
  const admin = await requireAdmin();
  if (isOwn(admin.id, String(formData.get("hostUserId") ?? ""))) backToTextPosts(OWN_REFUSAL);
  // The stop the page showed, by its moment: a page left open cannot lift a later stop of the same host.
  const since = new Date(String(formData.get("since") ?? ""));
  const done = Number.isNaN(since.getTime()) ? false : await letPostAgain({ hostUserId: String(formData.get("hostUserId") ?? ""), adminId: admin.id, since });
  backToTextPosts(done ? "She can post again." : "Nothing was changed: that stop is no longer there. The list below shows how things stand now.");
}

/** "Remove" on a host's intro video (plans/136-host-intro-video.md, rule 10): off her page, never taken again, written in the admins' record. */
export async function removeIntroVideoAction(formData: FormData) {
  const admin = await requireAdmin();
  const gone = await removeIntroVideoByStaff({ hostUserId: String(formData.get("hostUserId") ?? ""), videoKey: String(formData.get("videoKey") ?? ""), by: admin.id });
  backToPosts(gone ? INTRO_WORDS.staffRemoved : INTRO_WORDS.staffGone);
}

/**
 * Hosts in the six countries of plans/78 (part 6): people can apply from them from the day it was merged (the
 * founder's decision of 4 December 2026). This is the founder's stop: while it is off, nobody can apply from
 * these countries or change to one. A host who is there already goes on as before.
 */
export async function sixCountriesSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const on = formData.get("sixCountries") === "on";
  await setSwitches({ sixCountriesOff: !on });
  await recordAdminAction({ adminId: admin.id, action: "six countries switch set", detail: on ? "open" : "closed" });
  backToSettings(on ? "People can apply as hosts from the six countries." : "Nobody can apply as a host from the six countries now. Hosts who are there already go on as before.");
}

/**
 * "Tell me when a time opens" (plans/149-tell-me-when-a-time-opens.md): on from the day it was merged. This is the
 * founder's stop: while it is off, the link is not shown and nobody is told. Nobody's marked hours are deleted.
 */
export async function timeWaitsSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const on = formData.get("timeWaits") === "on";
  await setSwitches({ timeWaitsOff: !on });
  await recordAdminAction({ adminId: admin.id, action: "time waits switch set", detail: on ? "on" : "off" });
  backToSettings(on ? "Customers can ask to be told when a time opens." : "Nobody is told when a time opens now.");
}

/** The memberships switch: off, on for the hosts named by their handle, or on for everyone. */
/**
 * The switches for the phone apps (plans/45-phone-apps/01-the-door.md). The server reads them for
 * every request of an app, so a thing switched off here is refused to the apps, not only hidden.
 *
 * Memberships are saved by a step of their own (src/lib/membership/app-switch.ts): a turn to a
 * stricter position refuses new membership payments from the apps at once, then ends the card
 * steps an app had begun and records what was already sent, and only then counts as in force
 * (plans/45-phone-apps/13-memberships.md, decision 1). What it found is said back here.
 */
export async function appSwitchesAction(formData: FormData) {
  const admin = await requireMaster();
  const chosen = String(formData.get("appMemberships") ?? "");
  const appMemberships = chosen === "on" || chosen === "use_only" ? chosen : "off";
  const appOldestVersion = String(formData.get("appOldestVersion") ?? "").trim();
  // A slip in this field could tell every phone to update, or nobody. So it is saved only when it is a version, or empty.
  if (appOldestVersion !== "" && !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(appOldestVersion)) {
    backToSettings("The oldest allowed version must look like 1.2.0, or be left empty. Nothing was changed.");
  }
  const values = { appTips: formData.get("appTips") === "on", appAvailableNow: formData.get("appAvailableNow") === "on", appConversations: formData.get("appConversations") === "on", appOldestVersion } as const;
  // Memberships first: the stricter position must be refusing before anything else is looked at.
  const turn = await turnAppMemberships(appMemberships);
  await setSwitches(values);
  const membershipWords = { on: "on", use_only: "on, but nothing is bought in the app", off: "off" }[appMemberships];
  const found = turn.ended + turn.settled + turn.left > 0 ? ` (payments begun in an app: ${turn.ended} card steps ended, ${turn.settled} already sent and recorded, ${turn.left} left open)` : "";
  await recordAdminAction({
    adminId: admin.id,
    action: "phone app switches set",
    detail: `memberships ${membershipWords}${found}; tips ${values.appTips ? "on" : "off"}; available now ${values.appAvailableNow ? "on" : "off"}; messages ${values.appConversations ? "on" : "off"}; oldest version ${appOldestVersion || "none"}`,
  });
  const said = [
    "The switches for the phone apps were saved.",
    turn.ended > 0 ? `${turn.ended} card ${turn.ended === 1 ? "step" : "steps"} that had been begun in an app ${turn.ended === 1 ? "was" : "were"} ended; nothing was charged for ${turn.ended === 1 ? "it" : "them"}.` : "",
    turn.settled > 0 ? `${turn.settled} ${turn.settled === 1 ? "payment" : "payments"} begun in an app had already been sent, and ${turn.settled === 1 ? "is" : "are"} recorded as the bank shows ${turn.settled === 1 ? "it" : "them"}.` : "",
    turn.left > 0
      ? `Memberships in the apps refuse every new payment from now on, but the new position is not fully in force yet: ${turn.left} ${turn.left === 1 ? "payment" : "payments"} begun in an app ${turn.left === 1 ? "is" : "are"} still open (a member paying again for a month that did not go through, which is not cancelled because that would pause their membership, or one that could not be looked at just now). Save these switches again later to look once more.`
      : "",
  ];
  backToSettings(said.filter(Boolean).join(" "));
}

export async function membershipsSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const chosen = String(formData.get("memberships") ?? "");
  const position = chosen === "named" || chosen === "everyone" ? chosen : "off";
  if (position !== "named") {
    // Off (and everyone) are saved at once, whatever is typed in the list: switching off must never wait for a handle to be put right. The list stays as it was.
    await setSwitches({ memberships: position });
    const plain = position === "off" ? "off" : "on for everyone";
    await recordAdminAction({ adminId: admin.id, action: "memberships switch set", detail: plain });
    backToSettings(`Memberships are ${plain}.`);
  }
  const handles = [...new Set(String(formData.get("hosts") ?? "").split(/[\s,]+/).map((handle) => handle.replace(/^@/, "").toLowerCase()).filter(Boolean))];
  const found = handles.length ? await db.select({ userId: schema.hostProfiles.userId, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.handle, handles)) : [];
  const unknown = handles.filter((handle) => !found.some((host) => host.handle === handle));
  if (unknown.length > 0) backToSettings(`No host has the handle ${unknown.join(", ")}. Nothing was changed.`);
  await setSwitches({ memberships: position, membershipsHosts: found.map((host) => host.userId) });
  const words = `on for ${found.length === 0 ? "nobody yet" : found.map((host) => host.handle).join(", ")}`;
  await recordAdminAction({ adminId: admin.id, action: "memberships switch set", detail: words });
  backToSettings(`Memberships are ${words}.`);
}

/**
 * The switch for a host's own currency (plans/182-a-hosts-own-currency.md, part 14): off, on for the hosts named by
 * their handle, or on for everyone. The same form as the memberships switch, read and recorded in the same way.
 */
export async function ownCurrencySwitchAction(formData: FormData) {
  const admin = await requireMaster();
  const chosen = String(formData.get("ownCurrency") ?? "");
  const position = chosen === "named" || chosen === "everyone" ? chosen : "off";
  if (position !== "named") {
    // Off (and everyone) are saved at once, whatever is typed in the list: switching off must never wait for a handle to be put right. The list stays as it was.
    await setSwitches({ ownCurrency: position });
    const plain = position === "off" ? "off" : "on for everyone";
    await recordAdminAction({ adminId: admin.id, action: "own currency switch set", detail: plain });
    backToSettings(`A host's own currency is ${plain}.`);
  }
  const handles = [...new Set(String(formData.get("hosts") ?? "").split(/[\s,]+/).map((handle) => handle.replace(/^@/, "").toLowerCase()).filter(Boolean))];
  const found = handles.length ? await db.select({ userId: schema.hostProfiles.userId, handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(inArray(schema.hostProfiles.handle, handles)) : [];
  const unknown = handles.filter((handle) => !found.some((host) => host.handle === handle));
  if (unknown.length > 0) backToSettings(`No host has the handle ${unknown.join(", ")}. Nothing was changed.`);
  await setSwitches({ ownCurrency: position, ownCurrencyHosts: found.map((host) => host.userId) });
  const words = `on for ${found.length === 0 ? "nobody yet" : found.map((host) => host.handle).join(", ")}`;
  await recordAdminAction({ adminId: admin.id, action: "own currency switch set", detail: words });
  backToSettings(`A host's own currency is ${words}.`);
}

/** The tip fee by the card that pays the tip (plans/182, decision 12; part 14): one switch, born off. */
export async function tipCardFeeSwitchAction(formData: FormData) {
  const admin = await requireMaster();
  // Read strictly: anything that is not "on" counts as off, the safe side, as for the other switches.
  const on = formData.get("tipCardFee") === "on";
  await setSwitches({ tipCardFee: on });
  await recordAdminAction({ adminId: admin.id, action: "tip card fee switch set", detail: on ? "on" : "off" });
  backToSettings(`US-dollar tip fee by the card is ${on ? "on" : "off"}.`);
}
