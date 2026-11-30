/**
 * A mark only this server can make (plans/45-phone-apps/17-contacts-and-following.md, section 2).
 *
 * The app is never sent an account id. Where a screen must name a person back to the server (the
 * person a host keeps a time for, someone on a list of contacts, a followed host), it is sent a
 * mark of the asker and that person together instead, and hands it back as it came. The server
 * makes the marks of the asker's own list again and compares. So a mark names nobody to anyone
 * else, is of no use in another person's hands, and can only ever reach someone on the asker's
 * own list.
 *
 * `purpose` says what the mark is for, so that a mark made for one thing is never taken for
 * another. Without the server's secret no mark is made at all: one made with an empty secret
 * could be made by anybody.
 */
import { createHmac } from "node:crypto";

export function markFor(purpose: string, ...parts: string[]): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set. Check .env.local.");
  return createHmac("sha256", secret).update(`${purpose}:${parts.join(":")}`).digest("base64url");
}
