/**
 * The words of posts (plans/103-new-videos-as-posts.md), in one place, for the website and later
 * the phone apps. Plain text only: nothing here imports anything.
 */
export const POST_WORDS = {
  /** The section on a host's page. */
  title: (name: string) => `New from ${name}`,
  /** Said once under the section's title (choice C4): the player is only loaded when a person presses play. */
  cookies: (networkName: string) => `Playing loads ${networkName}'s player. ${networkName} sets its own cookies.`,
  play: (words: string) => `Play: ${words}`,
  watchOn: (networkName: string) => `Watch on ${networkName}`,
  more: "Show more",
  report: "Report",
  hide: "Hide",
  showAgain: "Show again",
  hiddenNote: "Hidden. Only you see this.",
  ownNote: "Only you see the buttons under each video.",
  hiddenDone: "Done. That video is hidden on Connect.",
  shownDone: "Done. That video is shown again.",
  /** "Show again" on a video whose title holds a refused word by now. */
  heldDone: "That video is not shown on Connect, because of a word in its title. Change the title on the network and it shows again by itself.",

  /** The host's slide, under a confirmed account on her Hosting page. */
  slide: (networkName: string) => `Show my new ${networkName} videos on Connect`,
  slideOn: (networkName: string) =>
    `On. Your new ${networkName} videos appear on your Connect page by themselves, and play in ${networkName}'s own player. Switch this off and they are removed from Connect at once.`,
  slideOff: (networkName: string) => `Off. None of your ${networkName} videos are shown on Connect.`,
  /** Added to "Account confirmed" (the founder's decision of 8 December 2026: on from that moment, with a line telling her). */
  onFromNow: (networkName: string) => ` Your new ${networkName} videos will now appear on your Connect page by themselves. You can switch that off below, under the account.`,
  /** The same in the phone app, where the slide stands under the account as well (part 3). */
  onFromNowInApp: (networkName: string) => ` Your new ${networkName} videos will now appear on your Connect page by themselves. You can switch that off under the account, here or on the website.`,
  failing: (networkName: string) =>
    `We have not been able to read your ${networkName} channel for a few days, so no new videos are added. If you closed or moved the channel, remove it here and add your channel again.`,

  aboutVideo: "Tell us what is wrong with this video. Only our team reads this.",

  /** The feed on the home page. */
  feedTitle: "New from your hosts",
  /** The feed's heading when every card in it is a suggested host's (the person follows nobody yet, or their hosts published nothing). */
  feedTitleSuggested: "New from hosts you might like",
  /** The mark on the card of a host the person does not follow (C15). Never why she is suggested. */
  suggested: "Suggested",
  feedCookies: "Playing loads the network's own player, which sets its own cookies.",
  feedCallNow: "Call now",
  feedBook: "Book a call",
  feedLoading: "Loading more…",
  feedMore: "Show more",
  feedEnd: "That is everything new from your hosts.",
} as const;

/** After the slide was moved: what became of it. `code` is her proof code, when it has to go back into the channel's description. */
export function slideWords(outcome: string, networkName: string, nameKey: string, code?: string): string {
  const words: Record<string, string> = {
    on: `Done. Your new ${networkName} videos will appear on your Connect page.`,
    off: `Done. Your ${networkName} videos are no longer shown on Connect.`,
    not_found: `Before we show the videos of @${nameKey}, we need to see once more that the channel is yours. Put the code ${code ?? ""} in the channel's description, save it, wait a minute, and switch this on again. You can remove the code afterwards.`,
    sign_in: `Before we show the videos of @${nameKey}, we need to see once more that the channel is yours. Press "Connect your ${networkName}" on Connect's website, under "Hosting", and sign in once. Your videos are shown from then on.`,
    no_account: `We could not read @${nameKey}. If the channel's name changed, remove the account and add it again.`,
    unavailable: "We could not check right now. Please try again in a few minutes.",
    busy: "Many people are checking right now. Please try again in a little while.",
    too_soon: "Please wait a moment before trying again.",
    limit: "You have tried many times. Please try again in an hour.",
    gone: "This made no change. Look at the account below to see where it stands.",
    taken: "The videos of that channel are shown for another host already. If the channel is yours, write to us.",
  };
  return words[outcome] ?? words.unavailable;
}
