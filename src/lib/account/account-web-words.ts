/**
 * What only the website's account page says (plans/171-the-app-in-your-language/01-the-groundwork.md, piece
 * 1b): the sentence for an account with no password, and the person's memberships, the projects they support,
 * their tips, the emails about hosts they follow, their saved cards.
 *
 * Kept apart from account-words.ts on purpose: the phone apps' account screen is answered from that file, and
 * shows nothing of a membership, a contribution or a tip (the stores' rules; src/lib/account/account-words.test.ts).
 */
export const ACCOUNT_WEB_WORDS = {
  photoTitle: "Your photo",

  // An account that signs in with Google or Facebook only. `{service}`: "Google", "Facebook", or the two below.
  noPassword: 'You sign in with {service}, so there is no password here. To add one, sign out and use "{forgot}" on the sign-in page.',
  googleOrFacebook: "Google or Facebook",

  // Memberships.
  membershipsTitle: "Memberships",
  membershipsLead: "Your memberships with hosts: your time, your receipts, and cancelling or resuming.",
  aHost: "A host",
  membershipInvited: "Invited",
  membershipJoining: "At the card step",
  membershipActive: "Member",
  membershipUnpaid: "Payment did not go through",
  membershipPaused: "Paused",
  membershipEnded: "Ended",

  // Projects you support.
  projectsTitle: "Projects you support",
  projectsLead: "Your contributions to hosts' projects: each payment, cancelling one that is only held, and stopping a monthly one.",
  projectBy: "{project}, by {host}",
  monthly: "{amount} every month.",
  once: "{amount}, once.",
  paid: "Paid.",
  ended: "Ended.",
  waitingCard: "Waiting for your card.",
  // `<when></when>`: the day and time, written by the person's own device.
  held: "Held on your card; taken on <when></when>. You can cancel until then.",
  pausedAccount: "Paused with one of the two accounts; nothing is charged.",
  running: "Running.",

  // Tips you gave.
  tipsTitle: "Tips you gave",
  tipsLead: "Your tips to hosts after a call. A tip that is only held can be cancelled on its own page.",
  tipFor: "{amount} for {host}",
  forCall: "For your call on <when></when>.",
  paidBack: "Paid; {amount} of it was paid back to your card.",
  cancelled: "Cancelled; nothing was charged.",
  cancelling: "Being cancelled.",
  lookedAt: "Being looked at by {app}.",
  // A tip's own three lines. In English they read as a contribution's do (`held`, `paid`, `waitingCard` above); they are
  // sentences of their own because "held" and "paid" take the gender of what they are said of in many languages, and a
  // tip and a contribution differ there (French: "un pourboire", "une contribution").
  tipHeld: "Held on your card; taken on <when></when>. You can cancel until then.",
  tipPaid: "Paid.",
  tipWaitingCard: "Waiting for your card.",

  hostingTitle: "Hosting",
  hostingLink: "Your host profile, payouts and calendar",

  // Emails about hosts the person follows (plans/31), only while those emails exist at all.
  followEmails: "Email me about hosts I follow, where I asked for it",
  followWhere: "Which emails, for which host, is chosen under <following>Hosts you follow</following>. Nothing is sent about a host you have not ticked there.",

  // Two words of other pages, as this page says them: the cards page's title (src/lib/booking/saved-card-rules.ts)
  // and the way to deleting an account (src/lib/profiles/delete-words.ts).
  cardsTitle: "Your cards",
  cardsLink: "See or remove your saved cards",
  deleteLink: "Delete my account",
} as const;

export type AccountWebWords = typeof ACCOUNT_WEB_WORDS;
