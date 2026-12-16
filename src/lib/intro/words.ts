/**
 * Every sentence about a host's introduction video (plans/136-host-intro-video.md), in one place:
 * the website and, later, the phone apps say the same.
 */
import { APP_NAME } from "@/lib/home/app-name";

export type SaveOutcome =
  | "saved"
  /** What she pasted is no link to a YouTube video. */
  | "bad_link"
  /** She has no confirmed YouTube channel. */
  | "no_channel"
  /** Her channel is from the days of a code in the bio: Connect holds no lasting number for it. */
  | "needs_sign_in"
  | "no_video"
  | "other_channel"
  | "no_embedding"
  | "for_kids"
  /** Staff took this very video down before, as a post or as an intro. */
  | "taken_down"
  /** She asked too often within the hour. */
  | "limit"
  /** YouTube could not be asked, or its answer could not be read. */
  | "try_later"
  /** Connect's own YouTube key is not set. */
  | "not_open";

export const INTRO_WORDS = {
  title: "Your intro video",
  navigation: "Intro video",
  about: "A short video of you at the top of your page. It starts by itself, without sound, when someone opens your page.",
  linkLabel: "Link to a YouTube video from your channel",
  linkHint: "It can be public or unlisted.",
  save: "Save",
  remove: "Remove",
  /** On her Hosting page, while she has one. */
  isSet: "Your intro video is on your page.",
  seePage: "See your page",
  /** A host with no YouTube channel (the founder, 15 December 2026: she is invited to connect one). */
  connectFirst: "Your intro video comes from YouTube. Connect your YouTube channel first. You can open a channel just for this, and an unlisted video is enough.",
  connectNotOpen: "Connecting YouTube is not open yet.",
  notOpen: "Not open yet.",

  /** After a press on "Save" or "Remove". `name` is her channel's @name without the @. */
  outcome: (outcome: SaveOutcome, name: string): string => {
    switch (outcome) {
      case "saved":
        return "Saved. Your intro video is on your page now.";
      case "bad_link":
        return 'That is not a link to a YouTube video. Paste the link from YouTube\'s "Share" button.';
      case "no_channel":
        return "Connect your YouTube channel first. Nothing was changed.";
      case "needs_sign_in":
        return 'Press "Connect your YouTube" once more, so that we know your channel. Then save your video. Nothing was changed.';
      case "no_video":
        return 'We could not find this video. A private video cannot be used: set it to "Unlisted" or "Public" at YouTube.';
      case "other_channel":
        return `This video is not from your YouTube channel @${name}. Nothing was changed.`;
      case "no_embedding":
        return 'YouTube does not let this video play on other sites. In YouTube Studio, open the video and tick "Allow embedding". Nothing was changed.';
      case "for_kids":
        return 'This video is marked "made for kids" at YouTube. Such a video cannot be an intro video. Nothing was changed.';
      case "taken_down":
        return `This video was taken down by ${APP_NAME}. It cannot be your intro video.`;
      case "limit":
        return "You have tried too often. Please try again in an hour.";
      case "not_open":
        return "Intro videos are not open yet. Nothing was changed.";
      case "try_later":
        return "We could not ask YouTube right now. Nothing was changed. Please try again later.";
    }
  },
  removed: "Removed. Your page shows no intro video.",

  /** On her public page. */
  cookies: "This video is played by YouTube. YouTube sets its own cookies.",
  play: (name: string) => `Play ${name}'s intro video`,
  frameTitle: (name: string) => `${name}'s intro video`,
  /** Only she reads this, on her own page, when YouTube's player says the video cannot be played. */
  ownCannotPlay: "Your intro video cannot be played. Choose another one on your Hosting page.",
  toHosting: "Hosting",
  /** The same in the phone apps, where the part is on her accounts screen. */
  ownCannotPlayApp: 'Your intro video cannot be played. Choose another one under "Hosting", "Your accounts".',
  needsSignInApp: `On ${APP_NAME}'s website, under "Hosting", press "Connect your YouTube" once more, so that we know your channel. Then save your video here.`,
  /** In the phone apps, where an account is connected on the website. */
  connectFirstApp: `Your intro video comes from YouTube. Connect your YouTube channel first, on ${APP_NAME}'s website, under "Hosting". You can open a channel just for this, and an unlisted video is enough.`,

  /** The founder's pages. */
  staffTitle: "Hosts' intro videos",
  staffAbout: `One YouTube video of a host's own channel, at the top of her ${APP_NAME} page. "Remove" takes it off her page, and that video cannot be saved again. She is not told, and she can save another one.`,
  staffRemoved: "That intro video is no longer on her page.",
  staffGone: "That host has no intro video (any more). Nothing was changed.",
} as const;
