/**
 * "A call that was really paid for", the one rule plan 52 counts with (plans/52-automatic-pause.md, decision 4a).
 * In a file of its own so that the round that pauses by itself (auto-pause.ts) and what staff's report card shows
 * (reports.ts, stand-in.ts; plans/62-stand-in-hosts.md, decisions 28b and 28c) count the very same.
 */
import { sql } from "drizzle-orm";

/**
 * A call that was really paid for (decision 4a): money was taken for it (a member's call by the
 * part of the month it used), and no bank took it back or is about to. Money given back
 * afterwards by the host or by Connect does not undo it: otherwise a host could give their money
 * back to the people who complained and make the complaints disappear.
 *
 * A bank's dispute is read where the money work reads it (collect.ts): the payment's own mark
 * while a dispute is open, the month's mark for a member's call, and the dispute's record once
 * one is lost. The marks are written first when a dispute arrives, so a dispute whose record
 * could not be written yet still takes the call out. A dispute on ANY of the call's payments
 * takes the whole call out: its own payment, or one for time that was added to it.
 */
const paidCallText = (call: string) => `(
    exists (select 1 from "payments" p where p.call_id = ${call}.id and p.status = 'charged' and coalesce(p.charged_cents, 0) > 0)
    and not exists (
      select 1 from "payments" q
      where q.call_id = ${call}.id
        and (
          q.dispute_open = true
          or exists (select 1 from "membership_months" m where m.id = q.month_id and m.dispute in ('open', 'lost'))
          or exists (select 1 from "disputes" d where d.payment_id = q.id and d.status = 'lost')
        )
    )
  )`;

/** The paid half alone, for a question that asks "not cancelled" itself. `call` is the name the calls table has in that question. */
export const paidCallOf = (call: string) => sql.raw(paidCallText(call));

/**
 * The whole rule, both halves: the call was not cancelled, and it was really paid for. Both are needed: a late
 * cancellation can be charged, and the paid half alone would count it.
 */
export const reallyPaidCall = (call: string) => sql.raw(`(${call}.cancelled_at is null and ${paidCallText(call)})`);
