/**
 * Where Google sends a host back after "Connect my YouTube" (plans/104-connect-your-youtube.md). This one
 * address is registered with Google. Whatever happens, the person ends in "My social media accounts" on their
 * Account page (plans/206-accounts-in-my-account.md): a host with a message, someone with no host profile with a
 * sentence only when something went wrong (plans/129-customers-connect-accounts.md).
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountsAddress } from "@/lib/profiles/accounts-address";
import type { NextRequest } from "next/server";
import { YOUTUBE_COOKIE, YOUTUBE_COOKIE_PATH, youtubeSettings } from "@/lib/profiles/youtube";
import { finishYouTubeLogin } from "@/lib/profiles/youtube-login";
import { isHost } from "@/lib/profiles/profiles";
import { photoAfterConnecting, photoAfterConnectOn } from "@/lib/profiles/photo-after-connect";
import { ownPageAfterIntro } from "@/lib/intro/intro";
import { afterStartSignIn, provenCount, takeBackPlace } from "@/lib/profiles/start-back";
import { requireUser } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const jar = await cookies();
  const note = jar.get(YOUTUBE_COOKIE)?.value;
  // Removed first, before the login check, the settings or any request: a second visit to this
  // address finds no note. (Two requests that both left the browser with it are from the same
  // person for the same channel, and saving the same channel twice gives the same result.)
  jar.delete({ name: YOUTUBE_COOKIE, path: YOUTUBE_COOKIE_PATH });

  // Whether the button was pressed on `/start` (plans/181): read, and gone, with the note.
  // Or on her own page, in "Add my intro video" (the founder, 29 December 2026).
  const backTo = takeBackPlace(jar, "youtube");
  const fromStart = backTo === "start";

  // Someone who is not logged in is sent to log in, and has to start again: from the Account page, which everyone has.
  const user = await requireUser("/account");
  const host = await isHost(user.id);
  // Her photo by itself after connecting: switched off (src/lib/profiles/photo-after-connect.ts says why). When on: how
  // many of her accounts count before the sign-in is finished; one more afterwards is an account she has just connected.
  const photoToo = host && photoAfterConnectOn();
  const provenBefore = photoToo ? await provenCount(user.id) : 0;
  const query = request.nextUrl.searchParams;
  const message = await finishYouTubeLogin({
    settings: youtubeSettings(),
    code: query.get("code"),
    state: query.get("state"),
    // Google names the permissions it gave in the address too, with spaces between them.
    scopes: query.get("scope"),
    refused: query.has("error"),
    note,
    userId: user.id,
    now: new Date(),
    quiet: !host,
    // Said in the reader's language (plans/171, piece 3e): the person is signed in here, so it is worked out as on every page.
    language: await viewerLanguage(),
  });
  if (photoToo) await photoAfterConnecting({ userId: user.id, network: "youtube", before: provenBefore, after: await provenCount(user.id) });
  // Started on `/start` by a host: back to "Connect and verify my accounts", which shows the account, her photo's place and the way on.
  if (fromStart && host) redirect(afterStartSignIn(message));
  // Started on her own page: back to it, with "Add my intro video" open, which now has the field for the link.
  const herPage = backTo === "page" && host ? await ownPageAfterIntro(user.id, message ?? null, true) : null;
  if (herPage) redirect(herPage);
  // "My social media accounts" is on the Account page for everyone (plans/206-accounts-in-my-account.md).
  redirect(accountsAddress(message ?? ""));
}
