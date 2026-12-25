/**
 * What applying to host, and the box at the top of the Hosting page, are refused with (the area
 * "hosting-refusals", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3c). Each is thrown as a
 * `ProfileError` made from its entry here, so that whoever catches it can say it in the reader's language
 * (`refusalSaid`, `refuseWith`).
 *
 * Only what those two steps throw themselves. What the profile form is refused with (her name, her "about" text,
 * her price, her handle as typed, her languages) moves with the form's own piece.
 *
 * Sentences only. Only the server says them.
 */
export const HOSTING_REFUSALS = {
  /** The tick beside the Host Agreement was not set. */
  tickFirst: "Please tick the box to accept the Host Agreement.",
  /** The Host Agreement in effect is not the one the form showed (src/legal/accept.ts, `STALE_AGREEMENTS`). */
  documentsChanged: "These documents have changed since this page was opened. Please read them again.",
  sellerKind: "Please say whether you offer calls as a business or as a private person.",
  country: "Choose the country you are based in from the list. For now, hosts can only be paid in those countries.",
  /** Someone who started payout setup before applying has a payout account in the United States. */
  payoutsElsewhere: "You started setting up a payout account for the United States, so you cannot apply from another country here. Please write to support.",
  alreadyHost: "You already have a host profile.",
  // Taken, blocked and look-alike handles all get the same answer.
  handleTaken: "That handle is not available.",
  /** A closed or paused account. */
  accountCannot: "Your account cannot do this at the moment.",
  /** The box, answered by someone who has no host profile. */
  noProfile: "You do not have a host profile yet.",
} as const;
