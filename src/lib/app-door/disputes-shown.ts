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
 * A paragraph of "what it means for her money" as the app is sent it (types.ts, `AppDispute["means"]`). `cut`: the
 * paragraph cut at the word that leads to her earnings, or null for a paragraph without one.
 *
 * A copy of the app from before this refuses the whole screen when nothing stands before the link. A translated
 * paragraph may begin with it ("<earnings>Ihre Einnahmen</earnings> zeigen …"): that one goes out whole as plain
 * words, which every copy can draw, with the cut beside it for a copy that knows `linkFirst`.
 */
export function meansLine(whole: string, cut: { before: string; earnings: string; after: string } | null): { words: string; earnings: { link: string; after: string } | null; linkFirst?: { link: string; after: string } } {
  if (!cut || cut.earnings === "") return { words: whole, earnings: null };
  if (cut.before !== "") return { words: cut.before, earnings: { link: cut.earnings, after: cut.after } };
  return { words: whole, earnings: null, linkFirst: { link: cut.earnings, after: cut.after } };
}

/**
 * Is this dispute one the app shows? Yes for one over a call's card payment (time added during
 * the call included) and for one over a membership's month. No for one over a contribution's
 * payment, which is also what a tip is, and no for a record that does not name exactly one thing.
 */
export function disputeInApp(dispute: { paymentId: string | null; monthId: string | null; contributionPaymentId: string | null }): boolean {
  if (dispute.contributionPaymentId) return false;
  return Boolean(dispute.paymentId) !== Boolean(dispute.monthId);
}
