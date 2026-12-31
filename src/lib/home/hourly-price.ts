/**
 * A host types her price per hour (plans/194-price-of-a-real-call-and-an-hourly-price-box.md, part 2). What is
 * stored does not change: cents for each 15 minutes, a quarter of what she typed. Every price, hold, charge and
 * refund is counted from that stored number as before (payments/pricing.ts).
 *
 * An hourly price that cannot be divided by four to the cent ($99.99) is taken as the nearest one that can
 * ($100.00): the stored quarter is rounded to the nearest cent, a half upwards.
 *
 * Plain numbers, importing nothing: the phone app reads this file too.
 */

/** The stored price for 15 minutes of an hourly price, both in cents. */
export const quarterOf = (hourCents: number): number => Math.floor((hourCents + 2) / 4);

/** The hourly price of a stored price for 15 minutes, both in cents. */
export const hourOf = (per15Cents: number): number => per15Cents * 4;

/** The hourly price as it is taken: the nearest one whose quarter is a whole number of cents. */
export const hourTaken = (hourCents: number): number => hourOf(quarterOf(hourCents));

/** What stands in the price field for a stored price: "100.00". */
export const hourBox = (per15Cents: number): string => (hourOf(per15Cents) / 100).toFixed(2);

/** The price of one minute of an hourly price, to the nearest cent. */
export const minuteOf = (hourCents: number): number => Math.floor((2 * hourCents + 60) / 120);
