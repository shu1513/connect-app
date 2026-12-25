/**
 * A host's introduction video (plans/136-host-intro-video.md; the area "intro",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e): the part "My intro video" on her Hosting page
 * and on the apps' accounts screen, what a press on "Save" or "Remove" answers, and the video's own words on her
 * public page. Only the server says them: the phone apps are handed each sentence.
 *
 * `{name}`: in `otherChannel` her channel's @name without the @; in `play` and `frameTitle` her display name.
 * `{button}`: the button "Connect my YouTube" as the reader's screen says it (the area "accounts", `connect`).
 * `{app}`: the app's name. "YouTube" and "YouTube Studio" are that company's own names, and the quoted words
 * ("Share", "Unlisted", "Allow embedding", "made for kids") are the words of its own screens: a translation uses
 * the word YouTube shows in that language.
 *
 * Not here: what only the founder reads (./words.ts, `staff…`), which stays English; and three small words that
 * stand in another area already (a sentence stands once): the form's button "Save" (the Account page's, `save`),
 * "Remove" under a saved video (`remove` of "My cards") and the link "Hosting" (the frame's, `hosting`).
 *
 * Sentences only. Imports nothing.
 */
export const INTRO_VIDEO_WORDS = {
  title: "My intro video",
  /** The part's name among the links that jump to the parts of the Hosting page. */
  navigation: "Intro video",
  about: "A short video of you at the top of your page. It starts by itself, without sound.",
  linkLabel: "Link to a YouTube video from my channel",
  linkHint: "It can be public or unlisted.",
  /** On her Hosting page, while she has one. */
  isSet: "Your intro video is on your page.",
  seePage: "See my page",
  /** A host with no YouTube channel (the founder, 15 December 2026: she is invited to connect one). */
  connectFirst: "Connect your YouTube channel first. A new channel with one video is enough.",
  connectNotOpen: "Connecting YouTube is not open yet.",
  notOpen: "Not open yet.",

  // After a press on "Save" (`introOutcomeSaid` in ./words.ts chooses).
  saved: "Saved. Your intro video is on your page now.",
  badLink: 'That is not a link to a YouTube video. Paste the link from YouTube\'s "Share" button.',
  noChannel: "Connect your YouTube channel first.",
  needsSignIn: 'Press "{button}" once more. Then save your video.',
  noVideo: 'We could not find this video. If it is private, set it to "Unlisted" or "Public" at YouTube.',
  otherChannel: "This video is not from your YouTube channel @{name}. Paste a link to a video from that channel.",
  noEmbedding: 'YouTube does not let this video play on other sites. In YouTube Studio, open the video and tick "Allow embedding".',
  forKids: 'This video is marked "made for kids" at YouTube. It cannot be your intro video.',
  takenDown: "This video was taken down by {app}. It cannot be your intro video.",
  limit: "You have tried too often. Please try again in an hour.",
  notOpenYet: "Intro videos are not open yet.",
  tryLater: "We could not ask YouTube right now. Please try again later.",
  /** After a press on "Remove". */
  removed: "Removed. Your page shows no intro video.",

  // On her public page.
  play: "Play {name}'s intro video",
  frameTitle: "{name}'s intro video",
  /** Only she reads this, on her own page, when YouTube's player says the video cannot be played. The link "Hosting" follows it. */
  ownCannotPlay: "Your intro video cannot be played. Choose another one on your Hosting page.",
  /** The same in the phone apps, where the part is on her accounts screen. */
  ownCannotPlayApp: 'Your intro video cannot be played. Choose another one under "Hosting", "My accounts".',
  needsSignInApp: 'On {app}\'s website, under "Hosting", press "{button}" once more. Then save your video here.',
  /** In the phone apps, where an account is connected on the website. */
  connectFirstApp: 'Connect your YouTube channel first, on {app}\'s website, under "Hosting". A new channel with one video is enough.',
} as const;

export type IntroVideoWords = typeof INTRO_VIDEO_WORDS;
