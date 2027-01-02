/**
 * What a person reads under each button before they connect an account (the area "accounts-terms",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e, rule 3 of that part): what the other company's
 * own screen will ask them, and what we read from the account. It is what a person goes ahead on when they press
 * the button, so it has an area of its own: a round of translating can leave it out until a lawyer has read it.
 * Nothing is recorded with the press but the connection itself.
 *
 * The companies' names and the words of their own screens ("Continue with Instagram", "Account type and tools")
 * are theirs: a translation uses the word that company's own screen shows in that language.
 *
 * `{app}`: the app's name. Only the server says these, on the website's Hosting page. Sentences only; imports nothing.
 */
export const ACCOUNTS_TERMS = {
  /**
   * Meta's rule, and the way round it: the one thing said under a button, the Instagram one (the founder, 1 January
   * 2027, his wording; plans/206-accounts-in-my-account.md). The long texts that stood under all three buttons are
   * gone: what is read from an account is in the Privacy Policy.
   */
  instagramKind:
    "Instagram requires a Creator or Business account. You can switch for free in about a minute: in Instagram's settings, choose \"Account type and tools\", then \"Switch to professional account\", then \"Creator\". You keep your followers, posts and name.",
} as const;
