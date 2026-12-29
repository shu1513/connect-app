/**
 * Back to `/start` after signing in at Instagram, YouTube or TikTok (plans/181-steps-on-their-own-pages.md): the
 * buttons of "Connect one account" there are the Hosting page's own, and the sign-in carries with it that it was
 * started on `/start`, in a cookie only this server reads and that is sent only to that network's return address.
 * Every other sign-in comes back as it always did: to the Hosting page, a customer's Account page, the photo pages.
 *
 * For the server only.
 */
import "server-only";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { cookies } from "next/headers";
import { db, schema } from "@/db";
import { withNotice } from "@/lib/notice";
import { startAddress } from "./start-screens";

const COOKIE = "connect_start_back";
type Network = "instagram" | "youtube" | "tiktok";
/**
 * Each network has a note of its own, sent only to that network's return address: a sign-in at Instagram that
 * comes back never takes the note of a YouTube sign-in that is still under way in another tab.
 */
const pathOf = (network: Network) => `/api/social/${network}`;

type Jar = Awaited<ReturnType<typeof cookies>>;

/**
 * Called where a sign-in starts. `sent`: what the pressed button's form sent. The form on `/start` says so; any
 * other press takes a note left from an unfinished sign-in away, so that it is never read for another one.
 */
/**
 * True when a form pressed on `/start` was drawn for another account than the one signed in now: a tab left open
 * while someone else signed in in this browser. Its press starts nothing for that other account (no sign-in at a
 * network, no ID check, no payout form). A form of any other page names no owner and is not judged here.
 */
export function notOwnStartForm(sent: unknown, userId: string): boolean {
  return sent instanceof FormData && sent.get("from") === "start" && sent.get("owner") !== userId;
}

export function noteStartBack(jar: Jar, network: Network, sent: unknown, maxAgeSeconds: number): void {
  if (sent instanceof FormData && sent.get("from") === "start") jar.set(COOKIE, "start", { httpOnly: true, secure: true, sameSite: "lax", path: pathOf(network), maxAge: maxAgeSeconds });
  else jar.delete({ name: COOKIE, path: pathOf(network) });
}

/** Called where a sign-in returns: whether it was started on `/start`. Read once, then gone. */
export function takeStartBack(jar: Jar, network: Network): boolean {
  const started = jar.get(COOKIE)?.value === "start";
  jar.delete({ name: COOKIE, path: pathOf(network) });
  return started;
}

/** How many of her accounts count for her page being live (`countsForLive`). */
export async function provenCount(userId: string): Promise<number> {
  const rows = await db
    .select({ id: schema.socialAccounts.id })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.userId, userId), isNotNull(schema.socialAccounts.confirmedAt), isNull(schema.socialAccounts.confirmedBy)));
  return rows.length;
}

/**
 * Where a sign-in that was started on `/start` leads: back to "Connect and verify my accounts", whether it connected an
 * account or not. With one, the screen shows the account, her photo and "Continue" to "My page is ready to share" (the founder,
 * 27 December 2026); without one, the buttons again. What the sign-in has to say goes with her either way.
 */
export function afterStartSignIn(said: string | null | undefined): string {
  const to = startAddress("account");
  return said ? withNotice(to, said) : to;
}
