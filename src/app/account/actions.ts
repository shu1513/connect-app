"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as steps from "@/lib/account/account-steps";
import { setFollowEmails } from "@/lib/follows/emails";
import { photoAddress } from "@/lib/profiles/photo-address";
import { googleSignInConfigured } from "@/lib/auth";
import { stopFacebookFor } from "@/lib/facebook-sign-in-store";
import { ownPhotoState, removePhoto } from "@/lib/profiles/photo";
import { ProfileError, removeSocialName } from "@/lib/profiles/profiles";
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

/**
 * Someone with no host profile takes a connected account away again, in "Your photo"
 * (plans/129-customers-connect-accounts.md). A photo taken from that account goes with it (plans/29), which is the
 * one thing said. Otherwise nothing is: the account's line is gone.
 */
export async function removeConnected(formData: FormData) {
  const user = await requireActiveUser("/account");
  let notice = "";
  let before: Awaited<ReturnType<typeof ownPhotoState>>["photo"] = null;
  let removed = false;
  try {
    before = (await ownPhotoState(user.id)).photo;
    await removeSocialName(user.id, String(formData.get("id") ?? ""));
    removed = true;
  } catch (error) {
    if (!(error instanceof ProfileError)) console.error("[profiles] a connected account could not be removed", error instanceof Error ? error.name : "error");
    notice = error instanceof ProfileError ? error.message : "Something went wrong. Nothing was changed. Please try again.";
  }
  if (removed && before && before.network !== "upload") {
    // The account is gone by now. Should this second look fail, only the sentence is left out: "Nothing was changed"
    // would be untrue, and the page shows what is there.
    const gone = await ownPhotoState(user.id).then(
      (state) => !state.photo,
      () => false,
    );
    if (gone) notice = "Your photo came from that account, so it was removed too.";
  }
  // With nothing to say, the address is the one the person is on already: the page is told that it changed. (Always:
  // an address with the same sentence as last time is one the person has been on, too.)
  revalidatePath("/account");
  redirect(photoAddress("/account", notice));
}
