import "server-only";
import { and, count, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { EMAIL_LIMITS, writtenEmails, type EmailKind } from "@/lib/email";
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

/**
 * Sends one of the two emails to the person's own address. Returns the sentence for staff.
 *
 * Whether THIS press's email was written is told by the step that writes it (`writtenEmails` in src/lib/email.ts),
 * so a press is told "sent", and written into the history, only for an email of its own: not for one that another
 * member of staff, or the person, caused in the same moment (Astra's and CodeRabbit's point). No database step is
 * held open while the login tool works: it needs connections of its own (the automatic security check's point).
 */
export async function sendLoginEmail(input: { adminId: string; userId: string; kind: LoginEmail }): Promise<string> {
  const [person] = await db.select({ id: schema.user.id, email: schema.user.email, emailVerified: schema.user.emailVerified, closedAt: schema.user.closedAt }).from(schema.user).where(eq(schema.user.id, input.userId));
  if (!person) throw new LoginHelpError("That account is not there. Nothing was sent.");
  if (person.closedAt) throw new LoginHelpError("This account is closed. Nothing was sent.");
  if (input.kind === "confirm" && person.emailVerified) throw new LoginHelpError("This email address is confirmed already. Nothing was sent.");
  const to = person.email.trim().toLowerCase();
  const limit = EMAIL_LIMITS[input.kind];
  const usedUp = `This address has had ${limit.max} of these emails in the last hour. Nothing was sent.`;
  // The allowance of one address, looked at before the login tool is asked: once it is used up, no further
  // link or code is made that no email would carry (Astra's point). Where emails are written it is kept again.
  const [recent] = await db
    .select({ count: count() })
    .from(schema.emailOutbox)
    .where(and(eq(schema.emailOutbox.to, to), eq(schema.emailOutbox.kind, input.kind), gt(schema.emailOutbox.createdAt, new Date(Date.now() - limit.hours * 3_600_000))));
  if ((recent?.count ?? 0) >= limit.max) throw new LoginHelpError(usedUp);
  // Without the request of the member of staff: the login tool then finds no login of theirs, and the email is
  // written in the account's own language (src/lib/language-kept.ts).
  const written: { to: string; kind: EmailKind; saved: boolean }[] = [];
  await writtenEmails.run(written, async () => {
    if (input.kind === "confirm") await auth.api.sendVerificationEmail({ body: { email: person.email, callbackURL: "/welcome" } });
    else await auth.api.requestPasswordReset({ body: { email: person.email, redirectTo: "/reset-password" } });
  });
  const mine = written.find((email) => email.to === to && email.kind === input.kind);
  // None: the login tool wrote no email (it found nothing to send), or writing it failed.
  if (!mine) throw new LoginHelpError("The email could not be written. Nothing was sent. Try again in a moment.");
  if (!mine.saved) throw new LoginHelpError(usedUp);
  await recordAdminAction({ adminId: input.adminId, action: LOGIN_EMAILS[input.kind].action, targetUserId: person.id });
  return LOGIN_EMAILS[input.kind].done;
}
