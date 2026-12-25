"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { deleteOwnAccount } from "@/lib/profiles/deleting";
import { getSignedIn } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

const HERE = "/account/delete";

/**
 * The press on the website's page (plans/45-phone-apps/19-deleting-your-account.md). The account
 * that is deleted is the one that is logged in: the form has no field that could name another,
 * and none is read. The switch, the tick, the password, the code and the limit of wrong tries
 * are all checked by the one function the phone app's door uses too.
 *
 * Why nothing was deleted is said in the reader's language (plans/171, part 4, piece 4i): the refusal knows its
 * sentence (the area "delete-account-refusals"), and the page shows what arrives as it is.
 */
export async function deleteAccountAction(formData: FormData) {
  const person = await getSignedIn();
  // The page's own gate: logged in, with a confirmed email address. Anyone else logs in and comes back.
  if (!person || person.closed || !person.emailVerified) redirect(`/login?next=${encodeURIComponent(HERE)}`);
  // Read before the press: afterwards the account is closed, and its own choice of a language can no longer be read.
  const language = await viewerLanguage();
  let refused: string | null;
  try {
    const outcome = await deleteOwnAccount({
      userId: person.id,
      // The same login the page was read with, handed to the login tool for its own checks.
      signIn: new Headers({ cookie: (await headers()).get("cookie") ?? "" }),
      ticked: formData.get("understood") === "on",
      password: String(formData.get("password") ?? ""),
      code: String(formData.get("code") ?? ""),
    });
    refused = "refused" in outcome ? refusalSaid(outcome.refused, language) : null;
  } catch (error) {
    console.error("[accounts] deleting an account failed", error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : "error");
    refused = words(language, "delete-account-refusals").failed;
  }
  if (refused) redirect(withNotice(HERE, refused));
  // The login is gone with the account: the login page says what happened.
  redirect("/login?notice=deleted");
}
