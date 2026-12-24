/**
 * What the sending service reports about one email after it took it: sent, delivered, or bounced
 * (src/app/api/ses/webhook/route.ts calls this; the reading of Amazon's message is in amazon-reports.ts).
 *
 * An email is named by its own number in the outbox, which it carries as a label (plans/110-email-through-amazon.md).
 * Amazon's number is not enough: when Amazon's answer to the sending is lost, the outbox never learns it.
 *
 * Any report proves that Amazon took the email. So a report about an email the outbox does not hold as sent marks it
 * as sent, in the same step: the helper then never tries it again, and a lost answer does not become a second copy.
 * The helper writes only while it holds the email's lease as "sending" (delivery.ts), so a late answer of its own
 * cannot write over this.
 *
 * The two marks, delivered and bounced, are only ever set, never emptied. So whatever order the reports arrive in, an
 * email counts as having arrived exactly when it was reported delivered and never reported bounced: a late
 * "delivered" cannot hide a bounce, and a late bounce still counts.
 *
 * Some emails start a count of days when they arrive: the notice of a take-back, and the founder's
 * answer to an objection (plans/46-part-3-money-owed.md, decision 6). For such an email the report
 * is written with the take-back's share locked first: the same lock under which the taking reads
 * this email at the last moment. So a bounce is either seen by that reading, or it is written
 * after the taking has started; never in between.
 */
import { and, eq, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { lockPayment } from "@/lib/payments/operations";
import type { Report } from "./amazon-reports";
import { suppressAddress } from "./delivery";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Records one report about the email with this number in the outbox. `from` is what the report says about the
 * sending itself: Amazon's number for the email, and when Amazon took it. False when the outbox has no such email.
 */
export async function recordEmailEvent(emailId: string, kind: "sent" | "delivered" | "bounced", note: string | null, now: Date = new Date(), from: { amazonId?: string | null; acceptedAt?: Date | null } = {}): Promise<boolean> {
  if (!UUID.test(emailId)) return false;
  return db.transaction(async (tx) => {
    const [email] = await tx.select({ id: schema.emailOutbox.id }).from(schema.emailOutbox).where(eq(schema.emailOutbox.id, emailId));
    if (!email) return false;
    const [debt] = await tx
      .select({ paymentId: schema.hostDebts.paymentId })
      .from(schema.hostDebts)
      .where(or(eq(schema.hostDebts.noticeEmailId, email.id), eq(schema.hostDebts.answerEmailId, email.id)));
    if (debt) await lockPayment(tx, debt.paymentId);
    const at = now.toISOString();
    // Amazon took it, whatever the outbox believed: sent, at the time Amazon names. A sign-in link's text is not kept
    // once the email is out, here as in the helper.
    await tx
      .update(schema.emailOutbox)
      .set({
        status: "sent",
        sentAt: sql`coalesce(${schema.emailOutbox.sentAt}, ${(from.acceptedAt ?? now).toISOString()}::timestamptz)`,
        ...(from.amazonId ? { providerId: from.amazonId } : {}),
        leaseUntil: null,
        lastError: sql`case when ${schema.emailOutbox.bouncedAt} is null then null else ${schema.emailOutbox.lastError} end`,
        body: sql`case when ${schema.emailOutbox.kind} in ('confirm', 'reset') then '' else ${schema.emailOutbox.body} end`,
      })
      .where(and(eq(schema.emailOutbox.id, email.id), ne(schema.emailOutbox.status, "sent")));
    if (kind === "sent") return true;
    await tx
      .update(schema.emailOutbox)
      .set(
        kind === "bounced"
          ? { bouncedAt: sql`coalesce(${schema.emailOutbox.bouncedAt}, ${at}::timestamptz)`, lastError: note }
          : // A note of a bounce is kept: the bounce still counts.
            { deliveredAt: sql`coalesce(${schema.emailOutbox.deliveredAt}, ${at}::timestamptz)`, lastError: sql`case when ${schema.emailOutbox.bouncedAt} is null then null else ${schema.emailOutbox.lastError} end` },
      )
      .where(eq(schema.emailOutbox.id, email.id));
    return true;
  });
}

/**
 * Writes down one report of Amazon's. Only a report about an email of the outbox does anything: its label names the
 * email, and the address that is stopped, or whose reminders are switched off, is the one that email was written to.
 * False when the report names no email the outbox holds; it is then let go.
 */
export async function applyReport(report: Report, now: Date = new Date()): Promise<boolean> {
  if (!report.emailId) return false;
  const known = await recordEmailEvent(report.emailId, report.mark ?? "sent", report.note, now, { amazonId: report.amazonId, acceptedAt: report.acceptedAt });
  if (!known) return false;
  if (!report.stopAddress && !report.complained) return true;
  const [email] = await db.select({ to: schema.emailOutbox.to }).from(schema.emailOutbox).where(eq(schema.emailOutbox.id, report.emailId));
  // An old email whose address was emptied meanwhile names nobody any more.
  if (!email?.to) return true;
  // A permanent bounce means we stop writing to that address.
  if (report.stopAddress) await suppressAddress(email.to, report.stopAddress);
  if (report.complained) {
    const address = email.to.trim().toLowerCase();
    // Marking our email as spam is the clearest "stop": reminders are switched off for that account too, and so are
    // advertising emails (plans/170). Once only,
    // when the complaint is new for the address, and in one step with keeping it: the topic may post a report twice,
    // and a person who switched their reminders on again afterwards keeps them on.
    await db.transaction(async (tx) => {
      const [fresh] = await tx.insert(schema.emailSuppressions).values({ address, reason: "complained" }).onConflictDoNothing().returning({ address: schema.emailSuppressions.address });
      if (fresh) await tx.update(schema.user).set({ reminderEmails: false, marketingEmails: false }).where(eq(schema.user.email, address));
    });
  }
  return true;
}
