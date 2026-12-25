/**
 * What applying to host, and the box at the top of the Hosting page, are refused with (the area
 * "hosting-refusals", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3c). Each is thrown as a
 * `ProfileError` made from its entry here, so that whoever catches it can say it in the reader's language
 * (`refusalSaid`, `refuseWith`).
 *
 * Only what those two steps throw themselves, and the two refusals every step of the Hosting page shares: no host
 * profile yet, and an account that cannot act (the profile's form, hiding her page and her rules throw them too;
 * a sentence stands once). What the profile form is refused with (her name, her "about" text, her price, her
 * handle, her languages) is the area "host-profile-refusals" (./host-profile-refusals.ts). A form that showed
 * another version of a document than the one in effect is refused with the one sentence of the area
 * "agreement-refusals" (src/legal/refusal-words.ts).
 *
 * Sentences only. Only the server says them.
 */
export const HOSTING_REFUSALS = {
  /** The tick beside the Host Agreement was not set. */
  tickFirst: "Please tick the box to accept the Host Agreement.",
  sellerKind: "Please say whether you offer calls as a business or as a private person.",
  country: "Choose the country you are based in from the list. For now, hosts can only be paid in those countries.",
  /** Someone who started payout setup before applying has a payout account in the United States. */
  payoutsElsewhere: "You started setting up a payout account for the United States, so you cannot apply from another country here. Please write to support.",
  alreadyHost: "You already have a host profile.",
  /** A closed or paused account, at any step of the Hosting page. */
  accountCannot: "Your account cannot do this at the moment.",
  /** A step of the Hosting page that needs a host profile, taken by someone who has none. */
  noProfile: "You do not have a host profile yet.",
} as const;
