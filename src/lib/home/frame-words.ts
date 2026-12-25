/**
 * The words of the frame around every page (plans/171-the-app-in-your-language/01-the-groundwork.md,
 * piece 1b): the foot, with the documents' short names and the small link "Language", and since part 2
 * (piece 2b) the top bar.
 *
 * In this folder, importing nothing, because the phone app reads it too.
 */
export const FRAME_WORDS = {
  rules: "Rules",
  terms: "Terms",
  paymentTerms: "Payment terms",
  privacy: "Privacy",
  hostAgreement: "Host agreement",
  copyright: "Copyright and complaints",
  identityCheck: "Identity check",
  language: "Language",
  signOut: "Sign out",

  // The top bar (plans/171, part 2, piece 2b). Its "Sign in" is the sign-in page's own word, and its "Find a
  // host" the search page's name (./sign-in-words.ts, ./search-words.ts). "Home" and "Messages" are also the
  // names of two places at the bottom of the phone apps.
  /** What a screen reader calls the row of links. */
  mainNav: "Main",
  home: "Home",
  following: "Following",
  hosting: "Hosting",
  messages: "Messages",
  /** With the number of things not read yet: "Messages (3)". */
  messagesUnread: "Messages ({unread})",
  account: "My account",
  createAccount: "Create an account",
  /** On a phone the links fold behind this one button. */
  menu: "Menu",
  menuUnread: "Menu ({unread})",
} as const;
