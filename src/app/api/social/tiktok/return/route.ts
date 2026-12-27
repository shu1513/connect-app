/**
 * Where TikTok sends a person back after "Connect my TikTok", and after "Use my TikTok photo"
 * (plans/33). This one address is registered with TikTok. Which of the two it is, is read from the
 * signed note the person's browser kept, never from the address. Whatever happens, a host ends on
 * the Hosting page with a message, or on the Account page when she asked for her photo there.
 * Someone with no host profile always ends in the photo part of the Account page, where they
 * connect (plans/129-customers-connect-accounts.md).
 *
 * A third kind comes from the phone app ("Use my TikTok photo", plans/129, part 2). Its browser sheet has no cookie
 * of ours, so its note is the value TikTok hands back. It is told first, and then no cookie is read or removed and
 * nobody has to be signed in to the website: whoever the browser knows is not the person in the app. It ends on a
 * fixed page that says nothing about the result.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { TIKTOK_BACK_COOKIE, TIKTOK_COOKIE, TIKTOK_COOKIE_PATH, tiktokSettings } from "@/lib/profiles/tiktok";
import { hostPartAddress } from "@/lib/profiles/host-part";
import { photoAddress } from "@/lib/profiles/photo-address";
import { finishTikTokLogin } from "@/lib/profiles/tiktok-login";
import { isAppPhotoNote } from "@/lib/profiles/login-note";
import { finishTikTokPhoto, finishTikTokPhotoFromApp, isPhotoReturn } from "@/lib/profiles/tiktok-photo";
import { isHost } from "@/lib/profiles/profiles";
import { afterStartSignIn, provenCount, takeStartBack } from "@/lib/profiles/start-back";
import { requireUser } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const asked = request.nextUrl.searchParams;
  if (isAppPhotoNote(asked.get("state"))) {
    await finishTikTokPhotoFromApp({ settings: tiktokSettings(), code: asked.get("code"), state: asked.get("state"), scopes: asked.get("scopes"), refused: asked.has("error"), now: new Date() }).catch((error: unknown) => {
      console.error("[tiktok] a photo's return from the app failed", error instanceof Error ? error.name : "error");
    });
    redirect("/photo/done");
  }
  const jar = await cookies();
  const note = jar.get(TIKTOK_COOKIE)?.value;
  // Removed first, before the login check, the settings or any request: a second visit to this
  // address finds no note. (Two requests that both left the browser with it are from the same
  // person for the same account, and saving the same account twice gives the same result.)
  jar.delete({ name: TIKTOK_COOKIE, path: TIKTOK_COOKIE_PATH });
  // The page "Use my TikTok photo" was pressed on (the Hosting page unless this says the Account page). Removed with the note.
  const photoPage = jar.get(TIKTOK_BACK_COOKIE)?.value === "account" ? "/account" : "/host";
  jar.delete({ name: TIKTOK_BACK_COOKIE, path: TIKTOK_COOKIE_PATH });
  // Whether "Connect my TikTok" was pressed on `/start` (plans/181): read, and gone, with the note.
  const fromStart = takeStartBack(jar, "tiktok");

  // Someone who is not logged in is sent to log in, and has to start again: from the Account page, which everyone has.
  const user = await requireUser("/account");
  const query = request.nextUrl.searchParams;
  const settings = tiktokSettings();
  const now = new Date();
  const back = { settings, code: query.get("code"), state: query.get("state"), scopes: query.get("scopes"), refused: query.has("error"), note, userId: user.id, now };
  // A sign-in for the host's photo carries its own kind of note, told here by its shape. Each of the two functions
  // checks its own kind of note by itself, so a note of one kind is never accepted as the other.
  // Said in the reader's language (plans/171, pieces 3e and 3f): the person is signed in here, so it is worked out as on every page.
  const language = await viewerLanguage();
  if (isPhotoReturn(note)) redirect(photoAddress(photoPage, await finishTikTokPhoto({ ...back, language })));
  const host = await isHost(user.id);
  const provenBefore = fromStart && host ? await provenCount(user.id) : 0;
  const said = await finishTikTokLogin({ ...back, quiet: !host, language });
  // Started on `/start` by a host: on to her next screen with one account more, otherwise back to "Connect one account".
  if (fromStart && host) redirect(afterStartSignIn(said, provenBefore, await provenCount(user.id)));
  // Where to is decided afterwards: someone who became a host while TikTok was answering finds the account in the list
  // on the Hosting page (the Account page of a host has no such list).
  redirect(host || (await isHost(user.id)) ? hostPartAddress("social", said) : photoAddress("/account", said));
}
