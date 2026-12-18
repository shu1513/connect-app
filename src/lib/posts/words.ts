/**
 * The words of posts (plans/103-new-videos-as-posts.md), in one place, for the website and later
 * the phone apps. Plain text only: nothing here imports anything.
 */
import { APP_NAME } from "@/lib/home/app-name";

export const POST_WORDS = {
  /** The section on a host's page. */
  title: (name: string) => `New from ${name}`,
  /** Said once under the section's title (choice C4): the player is only loaded when a person presses play. */
  cookies: (networkName: string) => `Playing loads ${networkName}'s player. ${networkName} sets its own cookies.`,
  play: (words: string) => `Play: ${words}`,
  more: "Show more",
  report: "Report",
  hide: "Hide",
  showAgain: "Show again",
  hiddenNote: "Hidden. Only you see this.",
  ownNote: "Only you see the buttons under each video.",
  hiddenDone: `Done. That video is hidden on ${APP_NAME}.`,
  shownDone: "Done. That video is shown again.",
  /** "Show again" on a video whose title holds a refused word by now. */
  heldDone: `That video is not shown on ${APP_NAME}, because of a word in its title. Change the title on the network and it shows again by itself.`,

  /** The host's slide, under a confirmed account on her Hosting page. */
  slide: (networkName: string) => `Show my new ${networkName} videos on ${APP_NAME}`,
  slideOn: (networkName: string) =>
    `On. Your new ${networkName} videos appear on your ${APP_NAME} page by themselves, and play in ${networkName}'s own player. Switch this off and they are removed from ${APP_NAME} at once.`,
  /** "As posts": her intro video is a thing of its own, with its own "Remove" (plans/136-host-intro-video.md, rule 9). */
  slideOff: (networkName: string) => `Off. None of your new ${networkName} videos are shown as posts on ${APP_NAME}.`,
  /** Added to "Account confirmed" (the founder's decision of 8 December 2026: on from that moment, with a line telling her). */
  onFromNow: (networkName: string) => ` Your new ${networkName} videos will now appear on your ${APP_NAME} page by themselves. You can switch that off below, under the account.`,
  /** The same in the phone app, where the slide stands under the account as well (part 3). */
  onFromNowInApp: (networkName: string) => ` Your new ${networkName} videos will now appear on your ${APP_NAME} page by themselves. You can switch that off under the account, here or on the website.`,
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

/**
 * The words of a host's short text posts (plans/144-text-posts-by-hosts.md, "The words on the screen"). The numbers
 * in them are handed in from src/lib/posts/text-rules.ts.
 */
export const TEXT_WORDS = {
  /** The box on her own page. Only she sees it. */
  boxTitle: "Write a post",
  boxEmpty: "Tell your followers what is new.",
  boxUnder: (max: number) => `Everyone can see a post. Up to ${max} characters, no web addresses.`,
  count: (has: number, max: number) => `${has} / ${max}`,
  post: "Post",
  posted: "Posted. Your followers see it on their home page.",

  /** When it is not posted. */
  nothing: "Write something first.",
  tooLong: (max: number, has: number) => `A post can be up to ${max} characters. This one has ${has}.`,
  webAddress: "Your post was not posted. Posts cannot hold web addresses. If yours has none, check that a space follows every full stop.",
  /** The sentence a message gets (src/lib/conversations/words.ts), with "post". */
  notAllowed: `Your post was not posted. It has words that ${APP_NAME} does not allow. Please take them out and post again.`,
  tooMany: (most: number, hours: number) => `You have posted ${most} times in the last ${hours} hours. Please try again later.`,
  /** The support address follows it. */
  stopped: "You cannot post at the moment, because two of your posts were removed. Write to us if you think this is a mistake.",
  /** The plan has no sentence for these: a press from a page that was open while something changed. */
  notNow: "You cannot post at the moment.",
  signedOut: "You are not signed in any more. Copy what you wrote, sign in again, and then post it.",
  wrong: "We could not post that right now. Please try again in a few minutes.",

  /** Under one of her own posts, and the box that asks first. */
  remove: "Delete",
  removeTitle: "Delete this post?",
  removeWords: "It is removed for everyone and cannot be brought back.",
  removeYes: "Delete",
  removeNo: "Keep it",
  removed: "Your post was deleted.",
  /** After "Delete" on a post that has an open report: it is gone for everyone and kept for the founder (M9). */
  removedKept: "Your post is no longer shown. Our team still has to look at it.",
  /** A press on "Delete" that changed nothing: the post is gone already, or it was hidden or taken down in the meantime. */
  notRemoved: "This made no change. Look at your posts below to see where they stand.",

  /** On her own page, on a post that three reports have hidden until the founder has looked (greyed, only she sees it). */
  waiting: "Not shown. Our team is looking at this post.",
  /** On her own page, on a post the founder took down (greyed, only she sees it). The founder's few words follow the first. */
  takenDown: `Removed by ${APP_NAME}: `,
  onlyYou: "Only you see this.",
} as const;

/** After the slide was moved: what became of it. `code` is her proof code, when it has to go back into the channel's description. */
export function slideWords(outcome: string, networkName: string, nameKey: string, canSignIn = true): string {
  const words: Record<string, string> = {
    on: `Done. Your new ${networkName} videos will appear on your ${APP_NAME} page.`,
    off: `Done. Your ${networkName} videos are no longer shown on ${APP_NAME}.`,
    // (While the sign-in is not set up there is no such button to send her to.)
    sign_in: canSignIn
      ? `Before we show the videos of @${nameKey}, we need to see once more that the channel is yours. Press "Connect your ${networkName}" on ${APP_NAME}'s website, under "Hosting", and sign in once. Your videos are shown from then on.`
      : `Before we show the videos of @${nameKey}, we need to see once more that the channel is yours, by a sign-in at ${networkName}. That is not possible at the moment. Please try again later, or write to us.`,
    gone: "This made no change. Look at the account below to see where it stands.",
    taken: "The videos of that channel are shown for another host already. If the channel is yours, write to us.",
  };
  return words[outcome] ?? "We could not do that right now. Please try again in a few minutes.";
}
