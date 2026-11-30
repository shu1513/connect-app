/**
 * Which bank disputes the phone app is shown (plans/45-phone-apps/16c-a-bank-disputes-page.md):
 * the one plain test, kept apart from everything that reads a database so that it is tested on
 * its own.
 *
 * The rule for the apps: nothing about a project, a contribution, a diary or a tip reaches them.
 * Every dispute names exactly one thing it is about, and the database itself enforces that. This
 * test looks at that and at nothing else, and it stands in front of everything: the dispute's
 * screen, the press of a choice, the list, the line on the home screen and every way that leads
 * to the screen. A dispute that fails it is answered exactly like one that does not exist.
 */

/**
 * Is this dispute one the app shows? Yes for one over a call's card payment (time added during
 * the call included) and for one over a membership's month. No for one over a contribution's
 * payment, which is also what a tip is, and no for a record that does not name exactly one thing.
 */
export function disputeInApp(dispute: { paymentId: string | null; monthId: string | null; contributionPaymentId: string | null }): boolean {
  if (dispute.contributionPaymentId) return false;
  return Boolean(dispute.paymentId) !== Boolean(dispute.monthId);
}
