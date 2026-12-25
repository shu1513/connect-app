/**
 * The sentences of the visitor's front page (plans/171-the-app-in-your-language/02-a-customers-way.md, piece
 * 2b): what someone who is not signed in reads at the front address of the website. Its "Sign in" is the
 * sign-in page's own word, its "Create an account" the top bar's, and the list of hosts under the box says
 * what every card of a host says (src/lib/home/host-card-words.ts).
 *
 * Only the website reads it. What a search engine or an AI reader is handed about the site stays English
 * (./found-words.ts): it names no language.
 */
export const FRONT_WORDS = {
  title: "Go from following to talking.",
  lead: "A private video call, just the two of you. You choose who, when and for how long.",
  /** What a screen reader says for the search box. */
  searchLabel: "Who would you like to talk to?",
  /** The grey words in the box. */
  searchPlaceholder: "Name or @handle",
  /** Not drawn (the founder, 21 December 2026: less to read); a screen reader still hears it. */
  searchHint: "Type a name or their @handle from Instagram, TikTok or YouTube.",
  idLine: "Every host confirms their ID before a call. Nothing is charged when you ask.",
  /** The link at the foot, for a creator. */
  becomeHost: "Become a host",
} as const;
