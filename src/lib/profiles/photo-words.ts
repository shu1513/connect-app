/**
 * The one sentence a person is told after "Use my Instagram photo", "Use my TikTok photo",
 * "Use my YouTube photo", "Update" or "Upload a photo" (plans/29, plans/33, plans/35, plans/129). Plain words in one place, for the
 * button's action, the return from TikTok and the upload's address.
 *
 * The sentences themselves stand in the areas "photo" (src/lib/home/photo-words.ts) and "photo-refusals"
 * (./photo-refusals.ts) since plans/171, piece 3f. Here is what picks one and fills it, in the reader's language.
 */
import type { PhotoOutcome, PhotoResult } from "./photo";
import { PHOTO, type PhotoSource } from "./photo-rules";
import { APP_NAME } from "@/lib/home/app-name";
import { APP_WORDS } from "@/lib/home/app-words";
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { CALL_NOW_WORDS } from "@/lib/home/call-now-words";
import { PHOTO_PART_WORDS, type PhotoPartWords } from "@/lib/home/photo-words";
import { say, type Values } from "@/lib/home/say";
import { PICTURE } from "@/lib/projects/rules";
import { words } from "@/words/areas";
import { ACCOUNTS_REFUSALS } from "./accounts-refusals";
import { HOSTING_REFUSALS } from "./hosting-refusals";
import { PHOTO_REFUSALS } from "./photo-refusals";
import { PHOTO_TERMS } from "./photo-terms";

/** An upload has no network to name: the sentences that name one are never said after an upload. */
const LABEL: Record<PhotoSource, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", upload: "social media" };

/** What stands between two sentences that follow one another in one line, as the reader's language writes it (`row`: "{before} {next}"). */
function gapIn(row: string): string {
  const from = row.indexOf("{before}");
  const to = row.indexOf("{next}");
  return from >= 0 && to > from ? row.slice(from + "{before}".length, to) : " ";
}

/** The number in the two sentences about a picture that is too small. */
const REASON_FILLS: Values = { points: PICTURE.minSide };

/**
 * Why a picture cannot be used, in the reader's language. `detail` is the reason as it was thrown and as the try
 * keeps it in the database: English. Where it is, to the letter, one of the sentences of the area
 * "photo-refusals", that sentence is said as `refusals` has it (the same area in the reader's language); anything
 * else is shown as it came.
 */
export function reasonSaid(detail: string, refusals: typeof PHOTO_REFUSALS, language: Language): string {
  for (const name of Object.keys(PHOTO_REFUSALS) as Array<keyof typeof PHOTO_REFUSALS>) {
    if (say(PHOTO_REFUSALS[name] as string, REASON_FILLS, "en") === detail) return say(refusals[name] as string, REASON_FILLS, language);
  }
  return detail;
}

/** The sentences `noticeIn` picks from, in one reader's language. */
export type NoticeSaid = {
  /** The area "photo". */
  photo: PhotoPartWords;
  /** The area "photo-refusals": why a picture cannot be used. */
  refusals: typeof PHOTO_REFUSALS;
  /** "Your account cannot do this at the moment. Nothing was changed.": it stands with the accounts' refusals (a sentence stands once). */
  cannot: string;
  /** How two sentences follow one another in one line ("{before} {next}"): the word of the box "Call now". */
  row: string;
};

/** The same in English: for the check scripts and the logs. */
export const ENGLISH_NOTICE: NoticeSaid = { photo: PHOTO_PART_WORDS, refusals: PHOTO_REFUSALS, cannot: ACCOUNTS_REFUSALS.cannotNow, row: CALL_NOW_WORDS.row };

/**
 * Nothing is said about a photo that passed its check (the founder, 15 December 2026): the answer is then empty,
 * and the person sees their new photo. Only a photo that did not pass, or a step that could not be done, is spoken of.
 *
 * `language`: the reader's (plans/171, piece 3f). Left out, the sentence is English: for the check scripts and the logs.
 */
export function photoNotice(result: PhotoResult, network: PhotoSource, language: Language = ENGLISH): string {
  if (language === ENGLISH) return noticeIn(result, network, ENGLISH_NOTICE, ENGLISH);
  return noticeIn(result, network, { photo: words(language, "photo"), refusals: words(language, "photo-refusals"), cannot: words(language, "accounts-refusals").cannotNow, row: words(language, "call-now").row }, language);
}

/** The sentence itself, picked from `said` and filled for a reader of `language`. */
export function noticeIn(result: PhotoResult, network: PhotoSource, said: NoticeSaid, language: Language): string {
  const own = said.photo;
  const label = LABEL[network];
  const upload = network === "upload";
  // A service refused the very picture that was the host's photo: that photo is no longer shown.
  if (result.outcome === "not_accepted" && result.tookDown) return own.tookDown;
  // The reason is a sentence of its own, and follows the first as the reader's language writes two sentences in a row.
  const unusable = upload ? own.unusableUpload : own.unusable;
  const all: Record<PhotoOutcome, string> = {
    shown: "",
    not_accepted: own.notAccepted,
    refused_before: own.refusedBefore,
    no_picture: upload ? own.noPictureUpload : network === "instagram" ? own.noPictureInstagram : network === "youtube" ? own.noPictureYouTube : own.noPictureTikTok,
    not_fetched: upload ? own.notFetchedUpload : own.notFetched,
    unusable: result.detail ? `${unusable}${gapIn(said.row)}${reasonSaid(result.detail, said.refusals, language)}` : unusable,
    not_checked: own.notChecked,
    stopped: upload ? own.stoppedUpload : own.stopped,
    cannot: said.cannot,
    locked: say(own.lockedTry, { app: APP_NAME }, language),
    no_account: say(own.noAccount, { network: label }, language),
    // (A try under way can be of either network, whichever button was pressed now.)
    running: own.running,
    limit: say(own.limit, { tries: PHOTO.triesPerDay }, language),
    busy: own.busy,
    no_checker: own.noChecker,
    place_taken: own.placeTaken,
    failed: own.failed,
    // (Said to a host and to a customer alike, so it names no page.)
    other_account: say(own.otherAccount, { network: label }, language),
    taken_account: say(own.takenAccount, { network: label }, language),
    already_returned: own.alreadyReturned,
  };
  return all[result.outcome];
}

const PART = PHOTO_PART_WORDS;
const english = (sentence: string, values: Values = {}) => say(sentence, { app: APP_NAME, ...values }, "en");

/**
 * English copies of the photo's sentences, with the site's name and a network's name filled in, for the check
 * scripts and the tests (plans/171, piece 3f). No screen reads them any more: a page asks for the areas "photo",
 * "photo-terms" and "photo-refusals" in the reader's language (`photoPartSaid`, ./photo-said.ts).
 */
export const PHOTO_WORDS = {
  title: PART.title,
  locked: english(PART.locked),
  none: PART.none,
  fromPictures: PART.fromPictures,
  fromCamera: PART.fromCamera,
  useInstagram: english(PART.use, { network: LABEL.instagram }),
  useTikTok: english(PART.use, { network: LABEL.tiktok }),
  useYouTube: english(PART.use, { network: LABEL.youtube }),
  update: PART.update,
  // "My cards" has the word (the area "cards").
  remove: CARDS_WORDS.remove,
  removed: PART.removed,
  noneToRemove: PART.noneToRemove,
  tooLarge: PHOTO_REFUSALS.tooLarge,
  choosePicture: PHOTO_REFUSALS.choosePicture,
  unreadable: PHOTO_REFUSALS.unreadable,
  chooseOne: PHOTO_REFUSALS.chooseOne,
  wentWrong: PART.wentWrong,
  chooseAccount: PHOTO_REFUSALS.chooseAccount,
  // The Hosting page's refusal (the area "hosting-refusals").
  needsProfile: HOSTING_REFUSALS.noProfile,
  tiktokOnWebsite: english(PART.tiktokOnWebsite),
  tiktokOnWebsiteAccount: english(PART.tiktokOnWebsiteAccount),
  connectOnWebsite: english(PART.connectOnWebsite),
  // What a person agrees to before the first photo is checked (the area "photo-terms").
  consentTitle: PHOTO_TERMS.title,
  consent: PHOTO_TERMS.consent,
  agree: PHOTO_TERMS.agree,
  // The apps' own word (the area "app").
  notNow: APP_WORDS.notNow,
  whoSees: PART.whoSees,
  whoSeesWithAccounts: PART.whoSeesWithAccounts,
  whoSeesAccounts: PART.whoSeesAccounts,
  noneForHosts: PART.noneForHosts,
  openOwn: PART.openOwn,
  openAccounts: PART.openAccounts,
} as const;
