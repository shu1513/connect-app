"use server";

import { redirect } from "next/navigation";
import { saveChoices } from "@/lib/follows/emails";
import { follow, FollowError, unfollow } from "@/lib/follows/follows";
import { EMAILS, readHours } from "@/lib/follows/rules";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { safeNext } from "@/lib/safe-next";
import { projectsOnFor } from "@/lib/safety/switches";
import { requireActiveUser, requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

// What a step here has to say travels to the next page in its address, already in the reader's language
// (plans/171, piece 2f): a refusal with a number in it ("You can follow up to 200 hosts.") cannot be said again
// from its finished English, and the page it lands on (the list, a host's page, the results of a call) need not
// know these sentences.

/** Where to go back to: the page the button was on, or the list. */
function backTo(formData: FormData): string {
  const back = safeNext(formData.get("back"));
  return back === "/" ? "/following" : back;
}

/**
 * Follows the host whose page has the handle in the form. Who follows comes from the login,
 * never from the form; who may be followed is decided in `follow`.
 */
export async function followAction(formData: FormData) {
  const user = await requireActiveUser();
  // No sentence when it worked (the founder, 21 December 2026): the button now reads "Following".
  let notice: string | null = null;
  try {
    await follow({ followerId: user.id, handle: String(formData.get("handle") ?? ""), now: new Date() });
  } catch (error) {
    if (!(error instanceof FollowError)) console.error("[follows] could not follow", error);
    const language = await viewerLanguage();
    notice = error instanceof FollowError ? refusalSaid(error, language) : words(language, "following").wentWrong;
  }
  redirect(notice === null ? backTo(formData) : withNotice(backTo(formData), notice));
}

/** Ends the person's own follow of a host, or says "Don't follow" before there is one. A paused person can do this too. */
export async function unfollowAction(formData: FormData) {
  const user = await requireUser();
  let notice: string | null = null;
  try {
    await unfollow({ followerId: user.id, hostId: String(formData.get("hostId") ?? ""), now: new Date() });
  } catch (error) {
    console.error("[follows] could not unfollow", error);
    notice = words(await viewerLanguage(), "following").wentWrong;
  }
  redirect(notice === null ? backTo(formData) : withNotice(backTo(formData), notice));
}

function problem(error: unknown, language: Language): string {
  if (error instanceof FollowError) return refusalSaid(error, language);
  console.error("[follows] could not save the choice of emails", error);
  return words(language, "following").wentWrong;
}

/**
 * Saves the person's choice of emails about one host they follow (plans/31): the two ticks and
 * the hours. Whose choices they are comes from the login. A paused person can switch off, not on;
 * that is decided in `saveChoices`.
 */
export async function saveChoicesAction(formData: FormData) {
  const user = await requireUser();
  const hours = readHours(String(formData.get("from") ?? ""), String(formData.get("to") ?? ""));
  const language = await viewerLanguage();
  let notice: string = words(language, "following").choicesSaved;
  if (hours === false) notice = words(language, "following-refusals").hoursWrong;
  else {
    try {
      const hostId = String(formData.get("hostId") ?? "");
      // While projects are not switched on for this host, the diary tick is not on the form: the saved choice is
      // left as it is, so it is still there when projects come back (plans/69, part 1). The same for a form that
      // was drawn without the box and is sent after the founder switched projects on.
      const tellPosts = formData.get("postsShown") === "1" && (await projectsOnFor(hostId)) ? formData.get("posts") === "on" : undefined;
      await saveChoices({ followerId: user.id, hostId, tellOnline: formData.get("online") === "on", tellPosts, hours, now: new Date() });
    } catch (error) {
      notice = problem(error, language);
    }
  }
  redirect(withNotice("/following", notice));
}

/** The one question on the results of a call: "Email you when Anna is available now?" Only that tick is set; the rest stays. */
export async function askOnlineAction(formData: FormData) {
  const user = await requireActiveUser();
  const language = await viewerLanguage();
  let notice = say(words(language, "following").askedOnline, { hours: EMAILS.perHostHours }, language);
  try {
    await saveChoices({ followerId: user.id, hostId: String(formData.get("hostId") ?? ""), tellOnline: true, now: new Date() });
  } catch (error) {
    notice = problem(error, language);
  }
  redirect(withNotice(backTo(formData), notice));
}
