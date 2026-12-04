/**
 * Counting back in calendar months, for the periods the app keeps things for (the clean-up in
 * retention.ts, and the picture of a report in safety/report-picture.ts). A file of its own so
 * that those two do not need each other for it. No database and no network here.
 */

/** The same day and time, this many months earlier. A day the earlier month does not have (31 March less one month) becomes its last day. */
export function monthsBefore(now: Date, months: number): Date {
  const then = new Date(now.getTime());
  const day = then.getUTCDate();
  then.setUTCDate(1);
  then.setUTCMonth(then.getUTCMonth() - months);
  const last = new Date(Date.UTC(then.getUTCFullYear(), then.getUTCMonth() + 1, 0)).getUTCDate();
  then.setUTCDate(Math.min(day, last));
  return then;
}
