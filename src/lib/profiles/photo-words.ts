/**
 * The one sentence a host is told after "Use my Instagram photo", "Use my TikTok photo",
 * "Update" or "Upload a photo" (plans/29, plans/33, plans/35). Plain words in one place, for the
 * button's action, the return from TikTok and the upload's address.
 */
import type { PhotoOutcome, PhotoResult } from "./photo";
import { PHOTO, type PhotoSource } from "./photo-rules";
import { APP_NAME } from "@/lib/home/app-name";

/** An upload has no network to name: the sentences that name one are never said after an upload. */
const LABEL: Record<PhotoSource, string> = { instagram: "Instagram", tiktok: "TikTok", upload: "social media" };

/** `asCustomer`: the person has no host profile, so their photo is only for hosts they ask (plans/35). */
export function photoNotice(result: PhotoResult, network: PhotoSource, asCustomer = false): string {
  const label = LABEL[network];
  const upload = network === "upload";
  const later = "Please try again in a few minutes.";
  // A service refused the very picture that was the host's photo: that photo is no longer shown.
  if (result.outcome === "not_accepted" && result.tookDown) {
    return "That photo was not accepted. It looks like it breaks the rules on nudity, violence or self-harm. It is the same picture as the photo you had, so that photo was taken down.";
  }
  const said: Record<PhotoOutcome, string> = {
    shown: asCustomer
      ? "Your photo passed the check and is saved. Hosts you ask for a call see it beside your name."
      : "Your photo passed the check and is saved. It is shown on your page whenever your page is open to everyone, and beside you wherever you appear in the search results.",
    not_accepted: "That photo was not accepted. It looks like it breaks the rules on nudity, violence or self-harm. Nothing was changed.",
    refused_before: "That photo was not accepted before, so it was not taken again. Nothing was changed.",
    no_picture: upload
      ? `We could not read your picture. Nothing was changed. ${later}`
      : network === "instagram"
        ? "We could not read a profile picture for your Instagram account. It must be a Creator or Business account. If you have changed its name, confirm the account again first."
        : "TikTok did not give us a profile picture for your account. Nothing was changed.",
    not_fetched: upload ? `We could not read your picture right now. Nothing was changed. ${later}` : `We could not fetch your photo right now. Nothing was changed. ${later}`,
    unusable: `${upload ? "That picture" : "Your profile picture"} cannot be used. ${result.detail ?? ""}`.trim(),
    not_checked: `Your photo could not be checked right now, so nothing was changed. ${later}`,
    stopped: `Something changed while we were ${upload ? "checking your picture" : "fetching your photo"}, so nothing was taken. Look below to see where things stand.`,
    cannot: "Your account cannot do this at the moment. Nothing was changed.",
    locked: `Your photo was removed by ${APP_NAME}, and you cannot choose another one.`,
    no_account: `Confirm your ${label} account first.`,
    // (A try under way can be of either network, whichever button was pressed now.)
    running: "Your last try for a photo is still under way. If you were sent to TikTok, finish there. Otherwise wait two minutes and try again.",
    limit: `You have tried ${PHOTO.triesPerDay} times in the last 24 hours, which is the limit. Please try again tomorrow.`,
    busy: "Many people are using this right now. Please try again in a little while.",
    no_checker: `Photos cannot be checked right now, so none can be taken. ${later}`,
    place_taken: "Another picture is being worked on right now. Please try again in a moment.",
    failed: "Something went wrong on our side, and we could not finish. Look below to see whether your photo changed before you try again.",
    other_account: `You signed in at ${label} with a different account from the one on your page. Nothing was changed. To change your account, press "Connect your ${label}".`,
    taken_account: `That ${label} account is confirmed for another host. Nothing was changed. If it is yours, write to us.`,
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
  update: "Update",
  remove: "Remove",
  removed: "Your photo was removed.",
  noneToRemove: "You have no photo to remove.",
  updateFetches: "\"Update\" fetches your profile picture again, for when you have changed it. ",
  staysUntil: "Your photo stays as it is until a new one has passed the check. (One exception: if the check refuses the very picture you already have, that photo is taken down.)",
  tooLarge: "A picture can be up to 10 MB.",
  choosePicture: "Please choose a picture.",
  unreadable: "The upload could not be read. Please try again.",
  chooseOne: "Please choose one picture.",
  wentWrong: "Something went wrong. Your photo was not changed. Please try again.",
  chooseAccount: "Choose one of your confirmed accounts.",
  needsProfile: "You do not have a host profile yet.",
  // Said by the phone app only.
  tiktokOnWebsite: `Using your TikTok profile picture is done on ${APP_NAME}'s website for now, under "Hosting".`,
  /** Before the first photo is sent or taken from an account: who looks at it, and why. The companies as the privacy page names them. */
  consentTitle: "Before your photo is checked",
  consent:
    "Before anyone sees your photo, our copy of it is checked automatically, to keep out pictures that break the rules. For that check our copy is sent, without your name or anything else about you, to these companies: OpenAI, Microsoft (Azure AI Content Safety) and Sightengine. Do you agree to that?",
  agree: "I agree",
  notNow: "Not now",
  // The photo of someone with no host profile, on the Account page (plans/35) and the app's Account screen
  // (plans/45-phone-apps/18-the-account-page.md).
  onHosting: "Your photo is on your Hosting page.",
  staysUntilCheck: "Your photo stays as it is until a new one has passed the check.",
  // Said by the phone app only (the website writes "Hosts see this letter." beside its own preview).
  noneForHosts: "You have no photo yet. Hosts see the first letter of your name.",
  openOwn: "Add, change or remove your photo",
} as const;

/**
 * What the Account page says first about the photo of someone with no host profile (plans/35): who
 * sees it, what is done with it, and the limits. The website's page and the app's Account screen
 * both read it from here.
 */
export function ownPhotoIntro(): string {
  return (
    `You can add a photo. Hosts you ask for a call see it beside your name, and so do hosts you follow. ${APP_NAME}'s own staff can see it too, to keep the rules; nobody else does. If you become a host, it is shown on your public page. The middle of your picture is shown, in a circle. ` +
    "We make our own copy and have it checked automatically before anyone sees it; for the check, our copy is sent to a checking service, without your name. " +
    `We keep our copy until you remove it (the privacy page says when we must keep one longer). You have one photo at a time, and ${PHOTO.triesPerDay} tries in 24 hours.`
  );
}

/** What the photo section says first, as the website says it; the app has no TikTok part yet. */
export function photoIntro(can: { instagram: boolean }): string {
  return (
    `Your page and the search results can show a photo in place of the first letter of your name. You can upload a picture${can.instagram ? ", or use the profile picture of your confirmed Instagram account" : ""}. ` +
    `We make our own copy and have it checked automatically before anyone sees it. For the check, our copy is sent to a checking service, without your name. We keep our copy until you remove it (the privacy page says when we must keep one longer). You have one photo at a time, and ${PHOTO.triesPerDay} tries in 24 hours. Of a picture you upload, the middle is shown, in a circle. When you ask another host for a call, they see this photo beside your name.` +
    (can.instagram ? " On Instagram it works for Creator and Business accounts." : "")
  );
}
