/**
 * "My photo" (plans/29, plans/33, plans/35, plans/129; the area "photo",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3f): the photo part a host has on her Hosting page
 * and on her Account page, and anyone else on the Account page; the same part on the phone apps' photo screen;
 * and the one sentence a person is told after "Use my Instagram photo", "Update", "Upload a photo" or "Remove".
 *
 * `{network}`: a network by its own name ("Instagram", "TikTok", "YouTube"), which no language changes and which
 * is written in the code. `{name}`: the account's own name, without the @. `{app}`: the app's name.
 *
 * Each outcome of a try is one whole sentence. (They were glued from pieces: "… Please try again in a few
 * minutes." was put behind six of them, and "That picture" or "Your profile picture" in front of one.)
 *
 * Not here: what a person agrees to before their first photo is checked (the area "photo-terms",
 * src/lib/profiles/photo-terms.ts); what the server refuses a step or a picture with (the area "photo-refusals",
 * src/lib/profiles/photo-refusals.ts); the small word "Remove" ("My cards" has it) and the apps' "Not now"; and
 * the three sentences that stand in the area "accounts" already: a sign-in that is not switched on, TikTok's
 * two switches, an account that cannot act (a sentence stands once).
 *
 * "My photo" stands here for the phone apps, which say it before the server has answered. The website's two
 * pages read their own heading (`photoTitle` of the area "account-web", which the apps never carry).
 *
 * Nothing here is about a project, a contribution, a diary or a tip. Sentences only. In this folder, importing
 * nothing, because the phone app reads it too.
 */
export const PHOTO_PART_WORDS = {
  title: "My photo",

  // The part itself.
  /** In place of the whole part, for someone whose photo was removed and reported. */
  locked: "Your photo was removed by {app}, and you cannot choose another one. If you have questions, write to us.",
  /** Beside the letter that stands in for a photo, on the website: for a host, and for anyone else. */
  noneLetter: "You have no photo yet. Your page shows this letter.",
  noneLetterForHosts: "You have no photo yet. Hosts see this letter.",
  /** For a host whose photo went a moment ago with the account it came from: "yet" would be wrong there. */
  letterInstead: "Your page now shows this letter instead of your photo.",
  /** The same in the phone apps, which draw no letter beside the sentence. */
  none: "You have no photo yet. Your page shows the first letter of your name.",
  noneForHosts: "You have no photo yet. Hosts see the first letter of your name.",
  /** Beside a photo that was taken from a connected account: "From Instagram @anna." */
  from: "From {network} @{name}.",
  /** One button for each connected account that can give a picture: "Use my Instagram photo". */
  use: "Use my {network} photo",
  /** The same button for the account the photo came from. */
  update: "Update",
  /** Over the place a file is chosen, with no photo yet and with one. */
  uploadFirst: "Upload a picture (JPEG, PNG or WebP, up to 10 MB)",
  uploadAnother: "Upload another picture (JPEG, PNG or WebP, up to 10 MB)",
  /** The website's button that sends the chosen file. */
  upload: "Upload a photo",
  /** The phone apps' two buttons for a picture. */
  fromPictures: "Choose from my pictures",
  fromCamera: "Take a picture",
  // The one thing said under "My photo" to someone with no host profile: who sees it. (A host's photo is on her public page.)
  whoSees: "Hosts you ask for a call see your photo beside your name, and so do hosts you follow.",
  /** The same for someone who has connected an account, or is offered to connect one (plans/132). */
  whoSeesWithAccounts: "Hosts you ask for a call see your photo and your connected accounts beside your name, and so do hosts you follow.",
  /** And for someone whose photo was removed and reported, who still has an account connected. */
  whoSeesAccounts: "Hosts you ask for a call see your connected accounts beside your name, and so do hosts you follow.",
  /** The button on the phone apps' Account screen that opens the photo's own screen. */
  openOwn: "Add, change or remove my photo",
  /** The same button beside a photo that was removed and reported, for someone who still has a connected account to take away (plans/137). */
  openAccounts: "My connected accounts",
  // Said by the phone apps only: by a copy from before the TikTok button, and for a TikTok account from the days of a
  // code, which has no number from TikTok (the app's own sign-in for the photo needs it, plans/129, part 2).
  tiktokOnWebsite: 'Using your TikTok profile picture is done on {app}\'s website for now, under "Hosting".',
  tiktokOnWebsiteAccount: "Using your TikTok profile picture is done on {app}'s website for now, on your Account page.",
  /** Said by the phone apps only, to someone with no host profile who has connected no account that can give a photo. */
  connectOnWebsite: "To use your Instagram, TikTok or YouTube picture, connect the account on {app}'s website first, on your Account page.",

  // What "Remove" answers with.
  removed: "Your photo was removed.",
  noneToRemove: "You have no photo to remove.",
  /** A step on the photo broke on our side. */
  wentWrong: "Something went wrong. Your photo was not changed. Please try again.",

  // What a try for a photo came to. Nothing is said about a photo that passed its check (the founder, 15 December 2026).
  /** A service refused the very picture that was the person's photo: that photo is no longer shown. */
  tookDown: "That photo did not pass the check. It is the photo you had, so it was taken down. Please use another photo.",
  notAccepted: "That photo did not pass the check. Please use another photo.",
  refusedBefore: "That photo did not pass the check before. Please use another photo.",
  /** No picture could be had: after an upload, and from each of the three networks. */
  noPictureUpload: "We could not read your picture. Nothing was changed. Please try again in a few minutes.",
  noPictureInstagram: "We could not read a profile picture for your Instagram account. It must be a Creator or Business account. If you have changed its name, connect the account again first.",
  noPictureYouTube: "We could not read a profile picture for your YouTube channel. Nothing was changed.",
  noPictureTikTok: "TikTok did not give us a profile picture for your account. Nothing was changed.",
  /** The picture could not be had just now: after an upload, and from a network. */
  notFetchedUpload: "We could not read your picture right now. Nothing was changed. Please try again in a few minutes.",
  notFetched: "We could not fetch your photo right now. Nothing was changed. Please try again in a few minutes.",
  /** The file is no picture we can use. The reason follows as a sentence of its own (the area "photo-refusals"). */
  unusableUpload: "That picture cannot be used.",
  unusable: "Your profile picture cannot be used.",
  notChecked: "Your photo could not be checked right now, so nothing was changed. Please try again in a few minutes.",
  /** Something else was done to the photo while this try was under way: after an upload, and from a network. */
  stoppedUpload: "Something changed while we were checking your picture, so nothing was taken. Look below to see where things stand.",
  stopped: "Something changed while we were fetching your photo, so nothing was taken. Look below to see where things stand.",
  /** A press by someone whose photo was removed and reported. */
  lockedTry: "Your photo was removed by {app}, and you cannot choose another one.",
  noAccount: "Connect your {network} account first.",
  /** (A try under way can be of any network, whichever button was pressed now.) */
  running: "Your last try for a photo is still under way. If you were sent to TikTok, finish there. Otherwise wait two minutes and try again.",
  limit: "You have tried {tries, plural, one {# time} other {# times}} in the last 24 hours, which is the limit. Please try again tomorrow.",
  busy: "Many people are using this right now. Please try again in a little while.",
  noChecker: "Photos cannot be checked right now, so none can be taken. Please try again in a few minutes.",
  placeTaken: "Another picture is being worked on right now. Please try again in a moment.",
  failed: "Something went wrong on our side, and we could not finish. Look below to see whether your photo changed before you try again.",
  /** (Said to a host and to a customer alike, so it names no page.) */
  otherAccount: "You signed in at {network} with a different account from the one you connected here. Nothing was changed.",
  takenAccount: "That {network} account is confirmed for another person. Nothing was changed. If it is yours, write to us.",
  alreadyReturned: "This sign-in was already used, or something changed in the meantime. Nothing more was done. Look below to see where things stand.",
  /** Back from TikTok with a note that is not this sign-in's, or too late. */
  notFinished: "Your photo was not taken from TikTok. Nothing was changed. Please try again.",
  /** The person closed TikTok's page, or pressed "Cancel" there. */
  leftTikTok: "You did not finish at TikTok. Nothing was changed.",

  // The page of the website someone ends on who signed in at TikTok from the phone app. (Its tab's name, "Thank you"
  // and its button are the ID check's same page's words, in the area "id-check".)
  doneWords: "Return to the {app} app. You can close this page.",

  // What only the phone apps say, on their own photo screen.
  app: {
    /** On the Hosting screens of someone who has not applied yet. */
    applyFirst: "You can choose a photo here once you have applied to host.",
    /** The question before "Remove" is sent. */
    removeAsk: "Remove your photo?",
    /** The phone's own picture chooser or camera could not hand a picture over. Nothing was sent. */
    noPicture: "The phone did not hand over a picture. Nothing was sent. Please try again.",
    /** The person left the screen (or signed out) while the phone was still getting the picture ready. */
    left: "You left this screen before the picture was ready. Nothing was sent.",
    noTikTok: "TikTok's page could not be opened on this phone. Nothing was changed. Please try again.",
    noCamera: "{app} may not use the camera on this phone. You can allow it in the phone's settings, or choose a picture you already have.",
  },
} as const;

export type PhotoPartWords = typeof PHOTO_PART_WORDS;
