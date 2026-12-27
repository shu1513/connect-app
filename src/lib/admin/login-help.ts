import "server-only";
import { and, count, desc, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { EMAIL_LIMITS } from "@/lib/email";
import { Refusal } from "@/lib/home/refusal";
import { recordAdminAction } from "@/lib/safety/audit";

/**
 * Help with logging in (plans/178-admin-for-a-support-team.md, part 4): the person's own two buttons, pressed for
 * them by staff. "Send the confirmation email again" and "Send a password reset email" go through the login tool's
 * own two steps, so the email, its link and its language are the ones the person would get by asking themselves,
 * and it counts against the same allowance of emails for one address (src/lib/email.ts). Staff never see the link,
 * and never see or set a password.
 */
export class LoginHelpError<T extends string = string> extends Refusal<T> {}

export type LoginEmail = "confirm" | "reset";

export const LOGIN_EMAILS: Record<LoginEmail, { action: string; done: string }> = {
  confirm: { action: "confirmation email sent again", done: "The confirmation email was sent again." },
  reset: { action: "password reset email sent", done: "A password reset email was sent." },
};

export function isLoginEmail(kind: string): kind is LoginEmail {
  return kind === "confirm" || kind === "reset";
}

type Reader = Pick<typeof db, "select">;

/** When the newest email of this kind to this address was written, by the database's clock. */
async function newestWritten(tx: Reader, to: string, kind: LoginEmail): Promise<Date | null> {
  const [row] = await tx
    .select({ createdAt: schema.emailOutbox.createdAt })
    .from(schema.emailOutbox)
    .where(and(eq(schema.emailOutbox.to, to), eq(schema.emailOutbox.kind, kind)))
    .orderBy(desc(schema.emailOutbox.createdAt))
    .limit(1);
  return row?.createdAt ?? null;
}

/** Sends one of the two emails to the person's own address. Returns the sentence for staff. */
export async function sendLoginEmail(input: { adminId: string; userId: string; kind: LoginEmail }): Promise<string> {
  const [person] = await db.select({ id: schema.user.id, email: schema.user.email, emailVerified: schema.user.emailVerified, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId));
  if (!person) throw new LoginHelpError("That account is not there. Nothing was sent.");
  if (person.closedAt) throw new LoginHelpError("This account is closed. Nothing was sent.");
  if (input.kind === "confirm" && person.emailVerified) throw new LoginHelpError("This email address is confirmed already. Nothing was sent.");
  const to = person.email.trim().toLowerCase();
  const limit = EMAIL_LIMITS[input.kind];
  return db.transaction(async (tx) => {
    // One press by staff at a time for one address and kind: two members of staff who press at the same moment
    // are answered one after the other, each for their own email (Astra's point). (Its own name: the step that
    // writes an email holds another one for the address, in a step of its own.)
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`login-help:${input.kind}:${to}`}))`);
    // The allowance of one address, looked at before the login tool is asked: once it is used up, no further
    // link or code is made that no email would carry (Astra's point). Where emails are written it is kept again.
    const [recent] = await tx
      .select({ count: count() })
      .from(schema.emailOutbox)
      .where(and(eq(schema.emailOutbox.to, to), eq(schema.emailOutbox.kind, input.kind), gt(schema.emailOutbox.createdAt, new Date(Date.now() - limit.hours * 3_600_000))));
    if ((recent?.count ?? 0) >= limit.max) throw new LoginHelpError(`This address has had ${limit.max} of these emails in the last hour. Nothing was sent.`);
    const before = await newestWritten(tx, to, input.kind);
    // Without the request of the member of staff: the login tool then finds no login of theirs, and the email is
    // written in the account's own language (src/lib/language-kept.ts).
    if (input.kind === "confirm") await auth.api.sendVerificationEmail({ body: { email: person.email, callbackURL: "/welcome" } });
    else await auth.api.requestPasswordReset({ body: { email: person.email, redirectTo: "/reset-password" } });
    // Where emails are written, a failure is kept from the caller and so is a used-up allowance: so look whether
    // an email was written, and say nothing was sent when none was.
    const after = await newestWritten(tx, to, input.kind);
    if (!after || (before && after.getTime() <= before.getTime())) throw new LoginHelpError("The email could not be written. Nothing was sent. Try again in a moment.");
    await recordAdminAction({ adminId: input.adminId, action: LOGIN_EMAILS[input.kind].action, targetUserId: person.id }, tx);
    return LOGIN_EMAILS[input.kind].done;
  });
}
