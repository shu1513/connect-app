/**
 * Writes the two reminders to a host who has earnings ready and gives no sign of life
 * (plans/79-silent-host-is-sent-her-earnings.md, decision 5). The rules are in
 * earnings-reminder-rules.ts, the words in uncollected-words.ts.
 *
 * Who gets one: a person who hosts, with an open account, whose last sign of life is 30 days old
 * or older and less than 90, who has more than the payout fee ready at Connect (less cannot
 * be collected by her own press), and who has not switched "reminder emails" off. Only the shares
 * Connect holds for her count: the reminder says what waits "at Connect" and what Connect sends by
 * itself after 90 days, and money in an own Stripe account of hers (plans/78) is neither. It is a reminder
 * like the others (the Terms of Service, section 15.3): it carries the link that stops reminders.
 *
 * Writing a reminder does not move her last active date.
 */
import { and, eq, gt, inArray, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { errorSummary, queueEmail } from "@/lib/email";
import { reminderFooter, unsubscribeHeaders, unsubscribeTokenFor } from "@/lib/notifications/unsubscribe";
import { formatMoney } from "./access";
import { hostsWithDatedShares, unsentEarnings, wouldCollect } from "./collect";
import { AT_CONNECT } from "./collect-place";
import { openSetAsides, setAsideIn } from "./set-aside";
import { earningsReminderExpiresAt, earningsReminderKey, FIRST_REMINDER_AFTER_DAYS, reminderDue, SEND_AFTER_DAYS } from "./earnings-reminder-rules";
import { payoutEmailSaid } from "./payout-email-said";
import { earningsReminderWords } from "./uncollected-words";
import { receiverLanguages } from "@/lib/receiver-language";

const DAY_MS = 24 * 3_600_000;

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** The daily round. Gives back how many reminders were written. One host's failure never stops the others. */
export async function writeEarningsReminders(now: Date, only?: { hostIds: string[] }): Promise<number> {
  const withShares = (await hostsWithDatedShares(now)).filter((id) => !only || only.hostIds.includes(id));
  if (withShares.length === 0) return 0;
  const silent = await db
    .select()
    .from(schema.user)
    .where(
      and(
        inArray(schema.user.id, withShares),
        lte(schema.user.hostLastActiveAt, new Date(now.getTime() - FIRST_REMINDER_AFTER_DAYS * DAY_MS)),
        gt(schema.user.hostLastActiveAt, new Date(now.getTime() - SEND_AFTER_DAYS * DAY_MS)),
        eq(schema.user.reminderEmails, true),
        isNull(schema.user.closedAt),
      ),
    );
  const due = silent.flatMap((found) => {
    const kind = found.hostLastActiveAt ? reminderDue(found.hostLastActiveAt, now) : null;
    return kind && found.hostLastActiveAt ? [{ found, kind, lastActiveAt: found.hostLastActiveAt, key: earningsReminderKey(found.id, found.hostLastActiveAt, kind) }] : [];
  });
  if (due.length === 0) return 0;
  // Most rounds find every due reminder already written: one read says which.
  const keys = due.map(({ key }) => key);
  const alreadyWritten = new Set((await db.select({ key: schema.emailOutbox.dedupeKey }).from(schema.emailOutbox).where(inArray(schema.emailOutbox.dedupeKey, keys))).map((row) => row.key));
  // Each reminder is written in the language of the host it is for (plans/171, piece 5h): one look-up for the round.
  const languages = receiverLanguages();
  let written = 0;
  for (const { found, kind, lastActiveAt, key } of due) {
    if (alreadyWritten.has(key)) continue;
    try {
      // What Connect holds for her and is ready, and the same test her own button makes. By where the money is, not
      // by her country (plan 83, part 3, piece 3b): a host in one of the six countries has her money in her own
      // Stripe account and gets no reminder, unless she moved there and left earnings at Connect.
      const ready = (await unsentEarnings(now, found.id)).filter((earning) => earning.heldBack === null && earning.payment.sellerCountry === null);
      // (Less what is set aside for a refund she gave after she was paid, plans/210: she is not told of money she
      // cannot collect.)
      const setAside = ready.length === 0 ? 0 : setAsideIn(await openSetAsides(db, found.id), AT_CONNECT, ready[0].payment.currency);
      if (!wouldCollect(ready, setAside)) continue;
      const readyCents = ready.reduce((sum, earning) => sum + earning.shareCents, 0);
      const person = { ...found, unsubscribeToken: found.unsubscribeToken ?? (await unsubscribeTokenFor(found.id)) };
      const language = await languages.of(found);
      const words = earningsReminderWords({ name: person.name, amount: formatMoney(readyCents - Math.min(setAside, readyCents)), link: `${appUrl()}/host` }, payoutEmailSaid(language));
      const told = await queueEmail(db, {
        to: person.email,
        subject: words.subject,
        text: [words.text, "", reminderFooter(person, language)].join("\n"),
        key,
        // A reminder that could not be sent in its window is dropped: the next one, or the send, comes instead.
        expiresAt: earningsReminderExpiresAt(kind, lastActiveAt),
        headers: unsubscribeHeaders(person),
      });
      if (told) written++;
    } catch (error) {
      // (Only the error's summary: the whole error can carry the email's words and her stop link.)
      console.error(`[earnings reminders] could not write the reminder for host ${found.id}; the next round looks again: ${errorSummary(error)}`);
    }
  }
  return written;
}
