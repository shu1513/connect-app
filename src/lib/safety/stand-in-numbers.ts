/**
 * The two numbers of the report "Someone else took my call"
 * (plans/179-someone-else-took-my-call-without-staff.md, part 1). In a file of their own, with
 * nothing else in it, so that the words and the rules can both read them.
 */

/**
 * The founder's number (25 December 2026): in the call together for this many minutes or less, and the customer
 * is not charged; longer, and the call is charged as usual (decision 1).
 */
export const STAND_IN_MINUTES = 3;
/** For how long after a call's booked end the report can be made (decision 3). */
export const STAND_IN_REPORT_HOURS = 24;

/**
 * How long the app goes on trying to finish the money of a reported call by itself, counted from the call's booked
 * end. After that staff are emailed once, and finish it by hand (plans/179, part 1, from Astra's reading of the code).
 */
export const STAND_IN_GIVE_UP_DAYS = 7;
