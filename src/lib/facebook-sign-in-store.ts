/**
 * "Continue with Facebook" (plans/107-continue-with-facebook.md): the two things that touch the database.
 * The rules and the words are in facebook-sign-in.ts.
 */
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import { FACEBOOK, hasAnotherWayIn } from "./facebook-sign-in";

const facebookOf = (userId: string) => and(eq(schema.account.userId, userId), eq(schema.account.providerId, FACEBOOK));

/** Whether a Facebook account can sign in to this account. */
export async function signsInWithFacebook(userId: string): Promise<boolean> {
  const [row] = await db.select({ id: schema.account.id }).from(schema.account).where(facebookOf(userId)).limit(1);
  return Boolean(row);
}

/**
 * Whether this sign-in is in the database this instant, for this account, and not run out. Asked anew each time:
 * the login tool remembers a sign-in for the length of one request, and a password reset may have removed it since.
 */
export async function signInStands(sessionId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.session.id })
    .from(schema.session)
    .where(and(eq(schema.session.id, sessionId), eq(schema.session.userId, userId), gt(schema.session.expiresAt, new Date())))
    .limit(1);
  return Boolean(row);
}

/** The names of the ways this account signs in: "credential" (a password), "google", "facebook". */
export async function signInWaysOf(userId: string): Promise<string[]> {
  return (await db.select({ way: schema.account.providerId }).from(schema.account).where(eq(schema.account.userId, userId))).map((row) => row.way);
}

/**
 * The person's own "Stop signing in with Facebook". Refused (false) while Facebook is the only way in that works
 * (`googleOn`: whether Google sign-in is set up today): the account would have no door left. Both steps under
 * one lock on the account's row, so two presses at once, or a press beside a change of the other ways, cannot
 * leave it with none.
 */
export async function stopFacebookFor(userId: string, googleOn: boolean): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, userId)).for("update");
    const ways = (await tx.select({ way: schema.account.providerId }).from(schema.account).where(eq(schema.account.userId, userId))).map((row) => row.way);
    if (!hasAnotherWayIn(ways, googleOn)) return false;
    await tx.delete(schema.account).where(facebookOf(userId));
    return true;
  });
}

/** No Facebook account can sign in to this account any more (after a password reset). Says whether there was one. */
export async function stopFacebook(userId: string): Promise<boolean> {
  const gone = await db.delete(schema.account).where(facebookOf(userId)).returning({ id: schema.account.id });
  return gone.length > 0;
}
