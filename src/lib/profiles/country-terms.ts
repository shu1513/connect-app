/**
 * What a host reads before she changes her country, starts a move or cancels one (the area "country-terms",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3h; part 3, rule 3): what the press does to her
 * payout account and to where her earnings go. She goes ahead on these sentences, so they are an area of their
 * own that a round of translating can leave out until a lawyer has read it.
 *
 * Only the server says them: the website's Hosting page, and the door for the phone apps, which never carry this
 * area (the apps show the sentences the door sends).
 *
 * `{app}`: the app's name. Sentences only.
 */
export const COUNTRY_TERMS = {
  // A wrong pick, while nobody has asked her for a call or paid her (plans/83, part 1).
  changeHint: "You can change this at once because you have not been paid through {app} yet. If you have started payout setup, it starts again from the beginning for the new country.",
  /** The phone app asks once more before it sends. */
  changeSure: "Change your country?",

  // A move (plans/83, part 2).
  moveHint:
    "Stripe never changes the country of a payout account. So a move means a second payout account, for your new country. We send you to Stripe's form, where Stripe checks your address, your ID and your bank there. Until Stripe has finished, nothing changes: you can be booked as before, and your earnings go to the payout account you have now.",
  /** The phone app asks once more before it sends. */
  moveSure: "Start your move?",
  /** The phone app's question before "Cancel the move". */
  cancelSure: "Cancel your move? The new payout account is closed. Nothing else changes.",
} as const;
