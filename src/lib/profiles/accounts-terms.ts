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
  youtube:
    'You sign in at Google and allow {app} to see your YouTube account, and your channel is confirmed at once. Google\'s screen says we can "view your YouTube account"; we read which channel is yours, its number and its @name, and nothing else. We cannot post, change or delete anything, and we never see your password.',
  tiktok: "You sign in at TikTok, and your account is confirmed at once. We never see your TikTok password.",
  instagram:
    "You sign in at Meta and share the account with us. On Meta's first screen you can choose \"Continue with Instagram\" and use your Instagram name and password: you need no Facebook account and no Facebook Page. Meta will then ask you to pick a business portfolio and the account to share; share only the one for your page. Meta's screen says we can \"access profile and posts\"; we read the account's number and name and nothing else. We never see your password.",
  /** Meta's rule, and the way round it: said under the Instagram button, on the website. */
  instagramKind:
    "Instagram lets only Creator and Business accounts sign in to other services. If yours is a personal account, you can switch it for free in about a minute: in the Instagram app, open your settings, then \"Account type and tools\", then \"Switch to professional account\", and choose \"Creator\". You keep your followers, your posts and your name.",
} as const;
