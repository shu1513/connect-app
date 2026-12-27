/**
 * Where Meta sends a person back after "Connect my Instagram". This address is registered with
 * Meta. Whatever happens, a host ends on the Hosting page with a message. Someone with no host
 * profile ends in the photo part of the Account page, where they connect, with a sentence only
 * when something went wrong (plans/129-customers-connect-accounts.md).
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { INSTAGRAM_COOKIE, INSTAGRAM_COOKIE_PATH, instagramSettings } from "@/lib/profiles/instagram";
import { finishInstagramLogin } from "@/lib/profiles/instagram-login";
import { hostPartAddress } from "@/lib/profiles/host-part";
import { photoAddress } from "@/lib/profiles/photo-address";
import { isHost } from "@/lib/profiles/profiles";
import { photoAfterConnecting } from "@/lib/profiles/photo-after-connect";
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
  // How many of her accounts count before the sign-in is finished: one more afterwards is an account she has just connected.
  const provenBefore = host ? await provenCount(user.id) : 0;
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
  // Where to is decided afterwards: someone who became a host while Meta was answering finds the account in the list
  // on the Hosting page (the Account page of a host has no such list).
  // A host who has just connected an account and has no photo gets the account's picture as her photo, by itself and
  // through the same check as "Use my … photo" (the founder, 27 December 2026; src/lib/profiles/photo-after-connect.ts).
  if (host) await photoAfterConnecting({ userId: user.id, network: "instagram", before: provenBefore, after: await provenCount(user.id) });
  // Started on `/start` by a host: back to "Connect one of my accounts", which shows the account, her photo and the way on.
  if (fromStart && host) redirect(afterStartSignIn(notice));
  redirect(host || (await isHost(user.id)) ? hostPartAddress("social", notice) : photoAddress("/account", notice));
}
