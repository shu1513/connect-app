/**
 * Where Meta sends a person back after "Connect my Instagram". This address is registered with
 * Meta. Whatever happens, the person ends in "My social media accounts" on their Account page
 * (plans/206-accounts-in-my-account.md): a host with a message, someone with no host profile with a
 * sentence only when something went wrong (plans/129-customers-connect-accounts.md).
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accountsAddress } from "@/lib/profiles/accounts-address";
import type { NextRequest } from "next/server";
import { INSTAGRAM_COOKIE, INSTAGRAM_COOKIE_PATH, instagramSettings } from "@/lib/profiles/instagram";
import { finishInstagramLogin } from "@/lib/profiles/instagram-login";
import { isHost } from "@/lib/profiles/profiles";
import { photoAfterConnecting, photoAfterConnectOn } from "@/lib/profiles/photo-after-connect";
import { afterStartSignIn, provenCount, takeStartBack } from "@/lib/profiles/start-back";
import { requireUser } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const jar = await cookies();
  const note = jar.get(INSTAGRAM_COOKIE)?.value;
  // Removed first, before the login check, the settings or any request: an ordinary second visit to
  // this address finds no note. (That is not "once only": a return that is sent twice stays tied to
  // the person who started, and goes through the same rules again as they stand then.)
  jar.delete({ name: INSTAGRAM_COOKIE, path: INSTAGRAM_COOKIE_PATH });

  // Whether the button was pressed on `/start` (plans/181): read, and gone, with the note.
  const fromStart = takeStartBack(jar, "instagram");

  // Someone who is not logged in is sent to log in, and has to start again: from the Account page, which everyone has.
  const user = await requireUser("/account");
  const host = await isHost(user.id);
  // Her photo by itself after connecting: switched off (src/lib/profiles/photo-after-connect.ts says why). When on: how
  // many of her accounts count before the sign-in is finished; one more afterwards is an account she has just connected.
  const photoToo = host && photoAfterConnectOn();
  const provenBefore = photoToo ? await provenCount(user.id) : 0;
  const query = request.nextUrl.searchParams;
  const notice = await finishInstagramLogin({
    settings: instagramSettings(),
    code: query.get("code"),
    state: query.get("state"),
    refused: query.has("error"),
    note,
    userId: user.id,
    now: new Date(),
    quiet: !host,
    // Said in the reader's language (plans/171, piece 3e): the person is signed in here, so it is worked out as on every page.
    language: await viewerLanguage(),
  });
  if (photoToo) await photoAfterConnecting({ userId: user.id, network: "instagram", before: provenBefore, after: await provenCount(user.id) });
  // Started on `/start` by a host: back to "Connect and verify my accounts", which shows the account, her photo's place and the way on.
  if (fromStart && host) redirect(afterStartSignIn(notice));
  // "My social media accounts" is on the Account page for everyone (plans/206-accounts-in-my-account.md).
  redirect(accountsAddress(notice ?? ""));
}
