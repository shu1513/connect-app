"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as steps from "@/lib/account/account-steps";
import { saidAfterUnlink, unlinkCalendar } from "@/lib/calendar/connections";
import { APP_NAME } from "@/lib/home/app-name";
import { withNotice } from "@/lib/notice";
import { setFollowEmails } from "@/lib/follows/emails";
import { photoAddress } from "@/lib/profiles/photo-address";
import { googleSignInConfigured } from "@/lib/auth";
import { stopFacebookFor } from "@/lib/facebook-sign-in-store";
import { removePhoto } from "@/lib/profiles/photo";
import { requireActiveUser, requireUser } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

// The steps below are shared with the phone app (src/lib/account/account-steps.ts): the same checks, the same writing.

export async function saveReminders(formData: FormData) {
  const user = await requireUser();
  await steps.saveReminders(user.id, formData.get("reminders") === "on");
  redirect("/account?notice=reminders");
}

/** "Email me calendar invitations for my calls" (plans/145-calls-in-your-own-calendar, part 1). */
export async function saveCalendarEmails(formData: FormData) {
  const user = await requireUser();
  await steps.saveCalendarEmails(user.id, formData.get("calendar") === "on");
  redirect("/account?notice=reminders");
}

/** The account's switch for emails about hosts the person follows (plans/31). Off also drops the ones still waiting. */
export async function saveFollowEmails(formData: FormData) {
  const user = await requireUser();
  await setFollowEmails(user.id, formData.get("follows") === "on");
  redirect("/account?notice=reminders");
}

export async function saveAccount(formData: FormData) {
  const user = await requireUser();
  // "saved", or which of the two was wrong ("name", "zone"): the page has a sentence for each.
  const outcome = await steps.saveDetails(user.id, { name: String(formData.get("name") ?? ""), timeZone: String(formData.get("timeZone") ?? "") });
  redirect(`/account?notice=${outcome}`);
}

/** "Stop signing in with Facebook" (plans/107-continue-with-facebook.md). Refused while Facebook is the only way in. */
export async function stopFacebookSignIn() {
  const user = await requireUser("/account");
  redirect(`/account?notice=${(await stopFacebookFor(user.id, googleSignInConfigured)) ? "facebook-off" : "facebook-only"}`);
}

/** The person removes their own photo, from the Account page (plans/35). A host does this on the Hosting page. */
export async function removeOwnPhoto() {
  const user = await requireActiveUser("/account");
  let notice: string;
  // Said in the reader's language, and it travels in the address so (plans/171, piece 3f).
  const said = words(await viewerLanguage(), "photo");
  try {
    notice = (await removePhoto({ userId: user.id, now: new Date() })) ? said.removed : said.noneToRemove;
  } catch {
    notice = said.wentWrong;
  }
  redirect(photoAddress("/account", notice));
}

/**
 * "Unlink" beside "Connected to Google Calendar." or "Connected to Outlook." (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md,
 * rule 8): the coming entries are removed from the person's calendar and our copy of the key is deleted. A paused
 * person can do it too: taking our key away is never refused. Nothing is said afterwards: the line is gone, and
 * the button is back. The step itself is the one the phone app sends (`unlinkCalendar`).
 */
export async function unlinkGoogleCalendar() {
  const user = await requireUser("/account");
  const was = await unlinkCalendar(user.id, new Date()).catch((error: unknown) => {
    console.error("[calendar] a calendar could not be unlinked", error instanceof Error ? error.name : "error");
    return null;
  });
  revalidatePath("/account");
  // Nothing is said for Google and Outlook. For Apple's Calendar: the person removes the subscription there themselves.
  const said = saidAfterUnlink(was, APP_NAME);
  redirect(`${said ? withNotice("/account", said) : "/account"}#calendar`);
}

