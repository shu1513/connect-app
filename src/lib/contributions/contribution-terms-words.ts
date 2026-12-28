/**
 * What a person AGREES to, or is told about their money and their rights, when they contribute to a project, and
 * on the page of a contribution or a tip (plans/171-the-app-in-your-language/04-everything-else.md, piece 4k;
 * rule 3 of that part): what is paid and how often, that the amount is first held and then taken, what a
 * contribution is and is not, whose decision giving it back is, the box of a monthly contribution, how long the
 * card step stays open and what follows, and what stopping does.
 *
 * **An area of its own, "contribution-terms", holding only such sentences**, so that a round of translating can
 * leave it out until a lawyer has read it. The database records which wording a person agreed to by a version
 * (`CONTRIBUTION_WORDING_VERSION` in ./wording.ts), and that version names this English text. What an agreement
 * shown in another language means is a question for the lawyer (docs/for-the-lawyer.md, section 116).
 *
 * **The sentences under "The summary" and `box` are the wording `CONTRIBUTION_WORDING_VERSION` names:** change
 * that version whenever the English of one changes. They moved here letter for letter, so the version did not
 * change. A test pins each of them (./contribution-words.test.ts). The boxes of OLDER versions are not here: the
 * email that confirms a monthly contribution quotes the box a person ticked, as it read then, and that is kept in
 * English beside the versions (./wording.ts).
 *
 * Three of the summary's sentences read as three of a tip's do (`heldOnce`, `bank` and `givingBack`: the area
 * "tip-terms"). They stand here a second time on purpose: each wording has a version of its own, and a change of
 * the one must never change what the other's version names.
 *
 * Only the website says these: the phone apps show nothing of a contribution or a tip, and this file is out of
 * their bundler's reach.
 *
 * What goes into a blank: a host's name, a project's name, the app's name, an amount of money ("$5.00").
 * "<when></when>": a moment the reader's own browser writes in its own time zone. "<b>…</b>": words to stress.
 * "<project>…</project>" and "<call>…</call>": the words that lead to the project's page and to the call's page.
 *
 * Sentences only. The functions that pick and fill one are in ./wording.ts and ./contribution-page.ts.
 */
export const CONTRIBUTION_TERMS = {
  // ---- The summary before paying (./wording.ts): the wording the version names.
  payMonthly: "You pay {amount} every month, starting with a hold today, until you stop.",
  payOnce: "You pay {amount}, once.",
  heldMonthly: "Each month the amount is first only held on your card, and normally taken three days later. Until it is taken you can cancel that month's payment and pay nothing for it.",
  heldOnce: "The amount is first only held on your card, normally for three days, and taken after that. Until it is taken you can cancel and pay nothing.",
  bank: "A bank can make that time shorter for a card. You are always shown, and sent by email, the real moment your money is taken.",
  supports: 'Your contribution supports {host}\'s project "{project}". It does not buy a call or any promised reward.',
  noCharity: "It is not a donation to a charity, and it gives you no charitable tax deduction.",
  givingBack: "Once money has been taken, giving it back is {host}'s decision.",
  /** For a monthly contribution only. It names the account page and its list as they are called. */
  stopAnyTime: 'You can stop at any time on "My account", under "Projects I support". It takes effect at once: no further month is held or taken. Money that was already taken is not returned by stopping.',
  /** The box a person ticks for a monthly contribution, as it reads in today's version. `app`: the app's name. */
  box: "I agree that {app} holds {amount} on my card today and every month, and takes it three days later each time, or sooner if my bank shortens the hold, until I cancel.",

  // ---- Around the summary, on the page before paying, of a contribution and of a tip alike.
  /** The amount, in strong letters over the summary. */
  once: "{amount}, once",
  monthly: "{amount} every month",
  /** Under the button that leads to the card step. */
  cardNext: "The next step asks for your card. Nothing is held until you have paid there.",

  // ---- The first lines of a contribution's own page, and of a tip's.
  leadOnce: "{amount}, once, to <project>{host}'s project</project>. It supports the project; it does not buy a call or any promised reward.",
  leadMonthly: "{amount} every month, to <project>{host}'s project</project>. It supports the project; it does not buy a call or any promised reward.",
  /** `reaches`: what the host receives of the tip. `fee`: the payment fee that comes out of it. */
  tipLead: "{amount}, once: a tip for <call>your call with {host}</call>. Of it, {reaches} is for {host} and {fee} is the payment fee. It is a thank-you; it does not buy a call or any promised reward.",
  /** The same while what the host receives is not known yet: a tip whose fee follows the card, before its card step (plans/182, decision 12). */
  tipLeadNoCard: "{amount}, once: a tip for <call>your call with {host}</call>. It is a thank-you; it does not buy a call or any promised reward.",
  /** A monthly contribution that waits while one of the two accounts is paused. */
  accountPaused:
    "This monthly contribution is paused, because one of the two accounts was paused. No new payment is started while it is paused. When that pause is over it carries on by itself, and the months in between are never charged; we write to you when that happens. You can stop it at any time.",

  // ---- The card step, over the card form: what pressing its button does.
  heldFirst: "<b>{amount}</b> is first only held on your card, and taken three days later (sooner if your bank makes the hold shorter; this page then shows the exact moment). Until it is taken you can cancel it and pay nothing.",
  /** After `heldFirst`, in the same paragraph, for a monthly contribution. */
  cardKept: "The card you use here is kept for the monthly payment.",
  /** The first payment's 30 minutes: of a contribution, and of a tip. */
  payUntilUndone: "You can pay until <when></when>. After that nothing is charged and this contribution is undone.",
  tipPayUntilUndone: "You can pay until <when></when>. After that nothing is charged and this tip is undone.",
  /** A later month's 7 days. */
  payUntilStopped: "You can pay until <when></when>. After that your monthly contribution is stopped, and nothing is owed.",

  // ---- A payment's line.
  /** Beside "Cancel, nothing is charged" on a held payment of a monthly contribution. */
  skipsOnly: "This skips this month only. Your contribution goes on.",
  /** Under a payment whose money was taken and of which nothing went back. */
  decision: "Giving it back is {host}'s decision.",

  // ---- "Stop contributing".
  stopping: "Stopping takes effect at once: no further month is held or taken, and a payment that is only held is let go. Money that was already taken is not returned by stopping.",
  /** The box that is ticked before the button is pressed. */
  stopTick: "Yes, stop my monthly contribution.",
} as const;
export type ContributionTerms = typeof CONTRIBUTION_TERMS;
