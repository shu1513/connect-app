/**
 * The one sentence a person is told after "Use my Instagram photo", "Use my TikTok photo",
 * "Use my YouTube photo", "Update" or "Upload a photo" (plans/29, plans/33, plans/35, plans/129). Plain words in one place, for the
 * button's action, the return from TikTok and the upload's address.
 */
import type { PhotoOutcome, PhotoResult } from "./photo";
import { PHOTO, type PhotoSource } from "./photo-rules";
import { APP_NAME } from "@/lib/home/app-name";

/** An upload has no network to name: the sentences that name one are never said after an upload. */
const LABEL: Record<PhotoSource, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", upload: "social media" };

/**
 * Nothing is said about a photo that passed its check (the founder, 15 December 2026): the answer is then empty,
 * and the person sees their new photo. Only a photo that did not pass, or a step that could not be done, is spoken of.
 */
export function photoNotice(result: PhotoResult, network: PhotoSource): string {
  const label = LABEL[network];
  const upload = network === "upload";
  const later = "Please try again in a few minutes.";
  // A service refused the very picture that was the host's photo: that photo is no longer shown.
  if (result.outcome === "not_accepted" && result.tookDown) {
    return "That photo did not pass the check. It is the photo you had, so it was taken down. Please use another photo.";
  }
  const said: Record<PhotoOutcome, string> = {
    shown: "",
    not_accepted: "That photo did not pass the check. Please use another photo.",
    refused_before: "That photo did not pass the check before. Please use another photo.",
    no_picture: upload
      ? `We could not read your picture. Nothing was changed. ${later}`
      : network === "instagram"
        ? "We could not read a profile picture for your Instagram account. It must be a Creator or Business account. If you have changed its name, connect the account again first."
        : network === "youtube"
          ? "We could not read a profile picture for your YouTube channel. Nothing was changed."
          : "TikTok did not give us a profile picture for your account. Nothing was changed.",
    not_fetched: upload ? `We could not read your picture right now. Nothing was changed. ${later}` : `We could not fetch your photo right now. Nothing was changed. ${later}`,
    unusable: `${upload ? "That picture" : "Your profile picture"} cannot be used. ${result.detail ?? ""}`.trim(),
    not_checked: `Your photo could not be checked right now, so nothing was changed. ${later}`,
    stopped: `Something changed while we were ${upload ? "checking your picture" : "fetching your photo"}, so nothing was taken. Look below to see where things stand.`,
    cannot: "Your account cannot do this at the moment. Nothing was changed.",
    locked: `Your photo was removed by ${APP_NAME}, and you cannot choose another one.`,
    no_account: `Connect your ${label} account first.`,
    // (A try under way can be of either network, whichever button was pressed now.)
    running: "Your last try for a photo is still under way. If you were sent to TikTok, finish there. Otherwise wait two minutes and try again.",
    limit: `You have tried ${PHOTO.triesPerDay} times in the last 24 hours, which is the limit. Please try again tomorrow.`,
    busy: "Many people are using this right now. Please try again in a little while.",
    no_checker: `Photos cannot be checked right now, so none can be taken. ${later}`,
    place_taken: "Another picture is being worked on right now. Please try again in a moment.",
    failed: "Something went wrong on our side, and we could not finish. Look below to see whether your photo changed before you try again.",
    // (Said to a host and to a customer alike, so it names no page.)
    other_account: `You signed in at ${label} with a different account from the one you connected here. Nothing was changed.`,
    taken_account: `That ${label} account is confirmed for another person. Nothing was changed. If it is yours, write to us.`,
    already_returned: "This sign-in was already used, or something changed in the meantime. Nothing more was done. Look below to see where things stand.",
  };
  return said[result.outcome];
}

/**
 * A host's photo in the phone app (third piece of plans/45-phone-apps/14-becoming-a-host.md): the
 * sentences of the website's photo section that the app says too. The website's page writes its
 * own with a moment of time set into them; a test looks for these words in the page, so the two
 * cannot drift apart unnoticed.
 */
export const PHOTO_WORDS = {
  title: "Your photo",
  locked: `Your photo was removed by ${APP_NAME}, and you cannot choose another one. If you have questions, write to us.`,
  none: "You have no photo yet. Your page shows the first letter of your name.",
  uploaded: "Uploaded",
  taken: "taken",
  uploadFirst: "Upload a picture",
  uploadAnother: "Upload another picture",
  uploadKinds: "(JPEG, PNG or WebP, up to 10 MB)",
  fromPictures: "Choose from your pictures",
  fromCamera: "Take a picture",
  useInstagram: "Use my Instagram photo",
  useTikTok: "Use my TikTok photo",
  useYouTube: "Use my YouTube photo",
  update: "Update",
  remove: "Remove",
  removed: "Your photo was removed.",
  noneToRemove: "You have no photo to remove.",
  tooLarge: "A picture can be up to 10 MB.",
  choosePicture: "Please choose a picture.",
  unreadable: "The upload could not be read. Please try again.",
  chooseOne: "Please choose one picture.",
  wentWrong: "Something went wrong. Your photo was not changed. Please try again.",
  chooseAccount: "Choose one of your confirmed accounts.",
  needsProfile: "You do not have a host profile yet.",
  // Said by the phone app only: by an app from before the TikTok button, and for a TikTok account from the days of
  // a code, which has no number from TikTok (the app's own sign-in for the photo needs it, plans/129, part 2).
  tiktokOnWebsite: `Using your TikTok profile picture is done on ${APP_NAME}'s website for now, under "Hosting".`,
  tiktokOnWebsiteAccount: `Using your TikTok profile picture is done on ${APP_NAME}'s website for now, on your Account page.`,
  // Said by the phone app only, to someone with no host profile who has connected no account that can give a photo.
  connectOnWebsite: `To use your Instagram, TikTok or YouTube picture, connect the account on ${APP_NAME}'s website first, on your Account page.`,
  /** Before the first photo is sent or taken from an account: who looks at it, and why. The companies as the privacy page names them. */
  consentTitle: "Before your photo is checked",
  consent:
    "Before anyone sees your photo, our copy of it is checked automatically, to keep out pictures that break the rules. For that check our copy is sent, without your name or anything else about you, to these companies: OpenAI, Microsoft (Azure AI Content Safety) and Sightengine. Do you agree to that?",
  agree: "I agree",
  notNow: "Not now",
  // The photo of someone with no host profile, on the Account page (plans/35) and the app's Account screen
  // (plans/45-phone-apps/18-the-account-page.md).
  // The one thing said under "Your photo" to someone with no host profile: who sees it. (A host's photo is on her public page.)
  whoSees: "Hosts you ask for a call see your photo beside your name, and so do hosts you follow.",
  // The same, for someone who has connected an account or is offered to connect one (plans/132-hosts-see-a-customers-accounts.md,
  // the founder, 15 December 2026: "Hosts see the name"): said before they connect, and for as long as one is connected.
  whoSeesWithAccounts: "Hosts you ask for a call see your photo and your connected accounts beside your name, and so do hosts you follow.",
  // And for someone whose photo was removed and locked, who still has an account connected: there is no photo to speak of.
  whoSeesAccounts: "Hosts you ask for a call see your connected accounts beside your name, and so do hosts you follow.",
  // Said by the phone app only (the website writes "Hosts see this letter." beside its own preview).
  noneForHosts: "You have no photo yet. Hosts see the first letter of your name.",
  openOwn: "Add, change or remove your photo",
  /** The same button beside a photo Connect locked, for someone who still has a connected account to take away (plans/137-disconnect-an-account.md). */
  openAccounts: "Your connected accounts",
} as const;

