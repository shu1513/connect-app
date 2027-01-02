/**
 * "My social media accounts" (plans/106-sign-in-only.md, plans/129-customers-connect-accounts.md,
 * plans/137-disconnect-an-account.md; the area "accounts", plans/171-the-app-in-your-language/03-a-hosts-way.md,
 * piece 3e): the list of a person's connected accounts with the buttons beside each, the button that connects
 * one, and what a person is told when they come back from the network's own sign-in. A host reads it on her
 * Hosting page and on the apps' accounts screen; anyone else where they connect an account for their photo.
 *
 * `{network}`: a network by its own name ("Instagram", "TikTok", "YouTube"), which no language changes and which
 * is written in the code. `{app}`: the app's name. `{name}`: the account's own name, without the @.
 *
 * Not here: the small word "Unlink" (the Account page's, `calendarUnlink` in src/lib/account/account-words.ts: a
 * sentence stands once); the long texts under the buttons, which say what the network's own screen will ask (the
 * area "accounts-terms", src/lib/profiles/accounts-terms.ts); and what the server refuses a step with (the area
 * "accounts-refusals", src/lib/profiles/accounts-refusals.ts).
 *
 * Sentences only. In this folder, importing nothing, because the phone app reads it too.
 */
export const ACCOUNTS_WORDS = {
  /** The part's name (the founder, 1 January 2027, asked for something shorter than "My social media accounts"; "My socials" is the builder's proposal, shown to him in a picture). */
  title: "My socials",
  /** The one line under the name, for a host only (the founder's wording, 1 January 2027): why she links one. Search finds a host by a linked account's name. */
  whyLink: "Link my socials so followers can find me by my handles.",
  /** Said in place of the buttons while none of the three sign-ins is set up. */
  none: "Connecting an account is not possible at the moment. Please try again later, or write to us.",
  /**
   * The one line of the phone apps' screen, where there is no button: connecting is done on the website. (It was a
   * whole paragraph with four more lines under it; the founder, 16 December 2026: "this is way too much text".)
   */
  introApp: 'You connect an account on {app}\'s website, under "My account".',
  confirmed: "Confirmed. It is shown on your page.",
  /** A YouTube channel with no public video (plans/136-host-intro-video.md, rule 12). It still counts for her page being live. */
  confirmedNotShown: "Confirmed. Shown on your page once the channel has a public video.",
  /** What an older phone app shows on its card for adding an account, which no longer adds one. */
  onWebsiteOnly: 'An account is connected on {app}\'s website, under "My account", by signing in at the network. Nothing is typed here any more.',
  /** An account from the days of the code that a person at Connect confirmed by reading it: shown, and it does not count (plans/62, decision 25). */
  confirmedByHand: "Confirmed. It is shown on your page. It does not count toward your page going live: for that, connect an Instagram, TikTok or YouTube account by signing in.",
  /** What the phone app asks before it takes an account away: "Unlink Instagram?". */
  unlinkAsk: "Unlink {network}?",
  /** The small word "Unlink" as a screen reader says it, with the account it stands beside: "Unlink Instagram @anna". */
  unlinkSays: "Unlink {account}",
  /** Under "Unlink Instagram?": what goes. `{network}`: the network's own name. (Search finds a host by a connected handle: src/lib/profiles/search.ts.) */
  unlinkGoes: "People can no longer find you by your {network} handle.",
  /** A second line, only where it is true of this account: her photo came from it, its videos are her posts, or both. */
  unlinkTakesPhoto: "This also removes your profile photo, which came from {network}.",
  unlinkTakesPosts: "This also removes your posts from {network}.",
  unlinkTakesBoth: "This also removes your profile photo and your posts from {network}.",
  /** Said to someone with no host profile whose photo came from the account that is now gone (plans/29). */
  photoWentToo: "Your photo came from that account, so it was removed too.",
  /** Only for a host with two or more accounts (plans/62-stand-in-hosts.md, "Heading choice"). */
  asHeading: "Use as my heading",
  isHeading: "This account is your heading: it stands under your name wherever people find or book you, and first on your page.",
  headingChanged: "Done. That account is now your heading.",
  removed: "That account is no longer on your profile.",
  /** The same on the website's Hosting page, by the network's name (the founder, 30 December 2026: the line above "seems like my profile has been removed"): "Instagram unlinked." */
  unlinked: "{network} unlinked.",
  /** The button that sends a person to the network's own sign-in: "Connect my Instagram". */
  connect: "Connect my {network}",

  // Said by the phone apps only, on their own screens.
  /** The card on the apps' Hosting screen: under the title with no account, and its button with and without one. */
  noneYet: "None yet.",
  myAccounts: "My accounts",
  howToConnect: "How to connect an account",
  /** On the accounts screen of someone who has not applied to host. */
  applyFirst: "You can connect an account once you have applied to host.",
  /** When a step's answer cannot be read: it may have been done or not. */
  notKnown: "We could not tell whether that was done. Look at what the screen shows now.",

  // What a person is told when they come back from the network's sign-in (the three return pages).
  /** A press on a button whose sign-in is not set up. */
  off: "Connecting with {network} is not switched on yet.",
  notConnected: "{network} was not connected. Nothing was changed. Please try again.",
  tryLater: "We could not connect {network} right now. Please try again later.",
  /** The person pressed "Cancel" on the network's own screen. */
  saidNo: "You did not connect {network}. Nothing was changed.",
  nowConfirmed: "{network} @{name} is confirmed.",
  /** The same when her new videos are shown from this moment (the founder's decision of 8 December 2026: on from then, with a line telling her). */
  nowConfirmedWithVideos: "{network} @{name} is confirmed. Your new {network} videos will now appear on your {app} page by themselves, and hosts you book see your newest videos. You can switch that off in My account, under the account.",
  /** The same for someone whose videos are no posts (no host profile, or posts are off for the network): the newest ones are shown to the hosts they book from this moment (plans/205-one-videos-slide.md), and they are told in the same message. */
  nowConfirmedBooked: "{network} @{name} is confirmed. Hosts you book now see your newest {network} videos. You can switch that off in My account, under the account.",
  /** Meta handed over a longer list of accounts than is read. */
  tooManyShared: "You shared more Instagram accounts than we can look through. Nothing was changed. Please try again and share only one.",
  /** TikTok's screen has two switches; one was switched off. */
  nameNotShared: "TikTok did not share your account's name with us. Nothing was changed. Please try again and leave both switches on at TikTok.",
  /** Google's screen has a box for YouTube; it was not ticked. */
  channelNotShared: "Google did not share your YouTube channel with us. Nothing was changed. Please try again and leave the YouTube box ticked on Google's screen.",
  noChannel: "That Google account has no YouTube channel. Nothing was changed. Please try again and choose the account your channel belongs to.",
  noName: "We could not use your channel's @name: {app} can keep a name of 3 to 30 English letters, digits, dots, dashes and underscores. Nothing was changed. Please write to us.",
} as const;

export type AccountsWords = typeof ACCOUNTS_WORDS;
