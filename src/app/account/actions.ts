"use server";

import { redirect } from "next/navigation";
import * as steps from "@/lib/account/account-steps";
import { setFollowEmails } from "@/lib/follows/emails";
import { photoAddress } from "@/lib/profiles/photo-address";
import { googleSignInConfigured } from "@/lib/auth";
import { stopFacebookFor } from "@/lib/facebook-sign-in-store";
import { removePhoto } from "@/lib/profiles/photo";
import { requireActiveUser, requireUser } from "@/lib/session";

// The two steps below are shared with the phone app (src/lib/account/account-steps.ts): the same checks, the same writing.

export async function saveReminders(formData: FormData) {
  const user = await requireUser();
  await steps.saveReminders(user.id, formData.get("reminders") === "on");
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
  try {
    notice = (await removePhoto({ userId: user.id, now: new Date() })) ? "Your photo was removed." : "You have no photo to remove.";
  } catch {
    notice = "Something went wrong. Your photo was not changed. Please try again.";
  }
  redirect(photoAddress("/account", notice));
}
