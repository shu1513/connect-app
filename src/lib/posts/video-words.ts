/**
 * A host's new videos shown as posts (plans/103-new-videos-as-posts.md; the area "videos",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e): the section on her public page with the words
 * of one video, and her own slide under a connected account on her Hosting page with what a press on it answers.
 * Only the server says them: the phone apps are handed each sentence.
 *
 * `{network}`: a network by its own name ("YouTube"), which no language changes and which is written in the code.
 * `{app}`: the app's name. `{name}`: in `title` the host's display name, in `slideSignIn…` her channel's @name
 * without the @. `{words}`: the video's own title, as she wrote it at the network. `{button}`: the button
 * "Connect my YouTube" as the reader's screen says it (the area "accounts", `connect`).
 *
 * Not here: the feed's own words, text posts and "Insights" (./words.ts: piece 3u of that plan), and the sentence
 * above a report of a video (the area "report-terms", with the report's page: part 4, piece 4g).
 *
 * Nothing in it is about a project, a diary, a contribution or a tip. Sentences only. Imports nothing.
 */
export const VIDEO_WORDS = {
  /** The section on a host's page. */
  title: "New from {name}",
  /** Said once for each network under the section's title (choice C4): the player is only loaded when a person presses play. */
  cookies: "Playing loads {network}'s player. {network} sets its own cookies.",
  play: "Play: {words}",
  more: "Show more",
  report: "Report",
  hide: "Hide",
  showAgain: "Show again",
  hiddenNote: "Hidden. Only I see this.",
  /** Said in the phone apps only, where "Hide" still stands under each video. On the website it is behind the "…". */
  ownNote: "Only I see the buttons under each video.",
  hiddenDone: "Done. That video is hidden on {app}.",
  shownDone: "Done. That video is shown again.",
  /** "Show again" on a video whose title holds a refused word by now. */
  heldDone: "That video is not shown on {app}, because of a word in its title. Change the title on the network and it shows again by itself.",

  /**
   * The one slide beside a linked account (the founder, 1 January 2027: "Show my Youtube videos", in place of
   * "Show my new YouTube videos on …" and "Show my newest videos to hosts I book"; plans/205-one-videos-slide.md).
   * Under it, while it is on, a line for each of the two things it shows: a host's new videos on her page, and a
   * person's newest videos to the hosts they book.
   */
  slide: "Show my {network} videos",
  slideOnBooked: "Hosts you book see your newest {network} videos.",
  slideOn: "On. Your new {network} videos appear on your {app} page by themselves, and play in {network}'s own player. Switch this off and they are removed from {app} at once.",
  failing: "We have not been able to read your {network} channel for a few days, so no new videos are added. If you closed or moved the channel, remove it here and add your channel again.",

  // After the slide was moved: what became of it (`slideSaid` in ./words.ts chooses).
  slideNowOn: "Done. Your new {network} videos will appear on your {app} page.",
  slideNowOff: "Done. Your {network} videos are no longer shown on {app}.",
  slideSignIn: 'Before we show the videos of @{name}, we need to see once more that the channel is yours. Press "{button}" on {app}\'s website, under "Hosting", and sign in once. Your videos are shown from then on.',
  /** The same while the sign-in is not set up: there is no such button to send her to. */
  slideSignInClosed: "Before we show the videos of @{name}, we need to see once more that the channel is yours, by a sign-in at {network}. That is not possible at the moment. Please try again later, or write to us.",
  slideGone: "This made no change. Look at the account below to see where it stands.",
  slideTaken: "The videos of that channel are shown for another host already. If the channel is yours, write to us.",
  slideFailed: "We could not do that right now. Please try again in a few minutes.",
} as const;

export type VideoWords = typeof VIDEO_WORDS;
